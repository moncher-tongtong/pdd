import type { GoogleAuth } from 'google-auth-library';
import { GoogleRemoteConfigSource } from './google-remote-config.source.js';

const flagsOf = (template: object) =>
  new GoogleRemoteConfigSource(
    { request: async () => ({ data: template }) } as unknown as GoogleAuth,
    'app',
  ).read();

describe('Remote Config 템플릿의 플래그 값', () => {
  it('불리언 파라미터의 기본값과 조건 값이 모두 같으면 그 값, 다르면 일부만 켜진 것이에요', async () => {
    expect(
      await flagsOf({
        parameters: {
          hello: { defaultValue: { value: 'true' }, valueType: 'BOOLEAN' },
          dial: { defaultValue: { value: 'false' }, valueType: 'BOOLEAN' },
          checkout: {
            defaultValue: { value: 'false' },
            conditionalValues: { beta: { value: 'true' } },
            valueType: 'BOOLEAN',
          },
          rollout: {
            defaultValue: { value: 'false' },
            conditionalValues: { half: { rolloutValue: { value: 'true' } } as never },
            valueType: 'BOOLEAN',
          },
        },
      }),
    ).toEqual({ hello: 'on', dial: 'off', checkout: 'partial', rollout: 'partial' });
  });

  it('앱의 기본값을 쓰라는 값은 앱처럼 켜진 것으로 봐요', async () => {
    expect(
      await flagsOf({
        parameters: {
          hello: { defaultValue: { useInAppDefault: true }, valueType: 'BOOLEAN' },
          dial: { conditionalValues: { beta: { value: 'false' } }, valueType: 'BOOLEAN' },
        },
      }),
    ).toEqual({ hello: 'on', dial: 'partial' });
  });

  it('그룹 안의 파라미터도 읽고 불리언이 아닌 파라미터는 빼요', async () => {
    expect(
      await flagsOf({
        parameters: {
          banner_text: { defaultValue: { value: 'hi' }, valueType: 'STRING' },
          legacy: { defaultValue: { value: 'true' } },
          legacy_text: { defaultValue: { value: 'hi' } },
        },
        parameterGroups: {
          camera: { parameters: { dial: { defaultValue: { value: 'true' }, valueType: 'BOOLEAN' } } },
        },
      }),
    ).toEqual({ legacy: 'on', dial: 'on' });
  });
});
