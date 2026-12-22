import type { GoogleAuth } from 'google-auth-library';
import {
  FlagSource,
  type RemoteFlagState,
} from '../../../features/remote-flag/interfaces/flag-source.interface.js';

/** Remote Config 템플릿의 값 하나예요. 롤아웃이나 개인화 값은 칸이 더 있지만 플래그를 매길 때는 쓰지 않아요. */
interface RemoteConfigValue {
  value?: string;
  useInAppDefault?: boolean;
}

interface RemoteConfigParameter {
  defaultValue?: RemoteConfigValue;
  conditionalValues?: Record<string, RemoteConfigValue>;
  valueType?: string;
}

/** Remote Config 템플릿에서 플래그를 읽는 데 쓰는 칸만 적었어요. */
interface RemoteConfigTemplate {
  parameters?: Record<string, RemoteConfigParameter>;
  parameterGroups?: Record<string, { parameters?: Record<string, RemoteConfigParameter> }>;
}

/**
 * 값 하나가 켜는지 끄는지예요. 앱의 기본값을 쓰라는 값은 켜는 것으로 봐요. 앱의 `FirebaseFlags`가 원격에 없는 플래그를 켜기 때문이에요.
 * 롤아웃이나 개인화처럼 사람마다 다른 값은 `undefined`예요.
 */
function turnsOn(value: RemoteConfigValue): boolean | undefined {
  if (value.useInAppDefault) return true;
  if (value.value === 'true') return true;
  if (value.value === 'false') return false;
  return undefined;
}

/**
 * 템플릿의 불리언 파라미터마다 플래그 값을 매겨요. 기본값과 조건 값이 모두 켜면 `on`, 모두 끄면 `off`, 아니면 `partial`이에요.
 * 문자열, 숫자, JSON 파라미터는 플래그가 아니라서 빼요. 타입을 적지 않은 옛 파라미터는 값이 모두 `true`나 `false`일 때만 플래그로 봐요.
 */
function flagStates(template: RemoteConfigTemplate): Record<string, RemoteFlagState> {
  const groups = Object.values(template.parameterGroups ?? {}).map((group) => group.parameters ?? {});
  const parameters = Object.assign({}, template.parameters, ...groups) as NonNullable<
    RemoteConfigTemplate['parameters']
  >;
  return Object.fromEntries(
    Object.entries(parameters).flatMap(([key, parameter]): [string, RemoteFlagState][] => {
      const values = [
        parameter.defaultValue ?? { useInAppDefault: true },
        ...Object.values(parameter.conditionalValues ?? {}),
      ].map(turnsOn);
      const typed = parameter.valueType && parameter.valueType !== 'PARAMETER_VALUE_TYPE_UNSPECIFIED';
      if (typed ? parameter.valueType !== 'BOOLEAN' : values.includes(undefined)) return [];
      if (values.every((on) => on === true)) return [[key, 'on']];
      if (values.every((on) => on === false)) return [[key, 'off']];
      return [[key, 'partial']];
    }),
  );
}

/** Firebase Remote Config REST API로 템플릿을 읽어 플래그 값으로 바꿔요. */
export class GoogleRemoteConfigSource extends FlagSource {
  constructor(
    private readonly auth: GoogleAuth,
    private readonly projectId: string,
  ) {
    super();
  }

  async read(): Promise<Record<string, RemoteFlagState>> {
    const { data } = await this.auth.request<RemoteConfigTemplate>({
      url: `https://firebaseremoteconfig.googleapis.com/v1/projects/${this.projectId}/remoteConfig`,
    });
    return flagStates(data);
  }
}
