import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import { WorkflowIdentity } from '../../features/map-sync/interfaces/workflow-identity.interface.js';
import type { Workflow } from '../../features/map-sync/interfaces/workflow-identity.interface.js';

/** GitHub Actions가 실행마다 서명해 주는 토큰을 봐요. 그래서 저장소에 비밀을 넣어 두지 않아도 돼요. */
export class ActionsIdentity extends WorkflowIdentity {
  private readonly keys: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    private readonly issuer: string,
    private readonly audience: string,
  ) {
    super();
    this.keys = createRemoteJWKSet(new URL('/.well-known/jwks', issuer));
  }

  async workflowOf(token: string): Promise<Workflow | undefined> {
    const { issuer, audience } = this;
    try {
      const { payload } = await jwtVerify<Workflow>(token, this.keys, {
        issuer,
        audience,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'repository', 'ref'],
      });
      return payload;
    } catch (error) {
      if (error instanceof errors.JOSEError) return undefined;
      throw error;
    }
  }
}
