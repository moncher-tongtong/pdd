/** 이 서버를 쓰는 사람이에요. 프로젝트가 여럿이어도 한 사람은 하나예요. */
export interface Person {
  id: string;
  name: string;
  /** GitHub에서 쓰는 이름이에요. 아직 로그인한 적이 없으면 없어요. */
  login?: string;
}

/** 로그인이나 초대처럼 정해진 때까지 한 사람을 대신하는 표예요. 원문은 남기지 않고 해시만 둬요. */
export interface Pass {
  hash: string;
  person: string;
  /** 1970년부터 센 초예요. */
  expiresAt: number;
}

/** 로그인한 곳이에요. */
export interface SessionPass extends Pass {
  /** 이 사람이 마지막으로 쓴 때예요. 1970년부터 센 초이고, 처음이면 없어요. */
  seenAt?: number;
}

/** 초대 코드예요. 만든 사람이 지금도 그 자리에 초대할 수 있을 때만 받아요. */
export interface InvitePass extends Pass {
  inviter: string;
}

/** GitHub에서 돌아온 앱이 로그인으로 바꿀 표예요. `challenge`가 가리키는 값을 아는 앱만 바꿔요. */
export interface SignInPass extends Pass {
  challenge: string;
}
