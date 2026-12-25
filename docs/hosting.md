# Nod 서버 배포하기

서버는 컨테이너 하나로 실행돼요. 고객의 데이터는 모두 볼륨 하나에 SQLite 파일로 저장해요.

다음을 먼저 준비해요.

- Docker를 돌릴 기계 한 대와 거기에 붙인 블록 볼륨 하나
- 앱이 접속할 주소와 운영자가 열 주소. 호스트 이름이나 포트가 달라야 해요. 여기서는 `https://pdd.example`과 `https://admin.pdd.example`로 적어요
- 두 주소의 TLS를 맡을 프록시

## GitHub App 만들기

1. GitHub의 **Settings**에서 **Developer settings**, **GitHub Apps**, **New GitHub App**을 차례로 눌러요.
2. 다음 항목만 채우고 나머지는 그대로 둬요.

   | 항목 | 값 |
   |---|---|
   | **GitHub App name** | 고객이 로그인할 때 보는 이름이에요. GitHub 전체에서 하나뿐이어야 해요 |
   | **Homepage URL** | `https://pdd.example` |
   | **Callback URL** | `https://pdd.example/sign-in/github/callback` |
   | **Add callback URL**로 추가한 항목 | `https://admin.pdd.example/sign-in/github/callback` |
   | **Webhook**의 **Active** | 꺼요 |
   | **Permissions** | 모두 **No access**로 둬요 |
   | **Where can this GitHub App be installed?** | **Any account**. 다른 것을 고르면 고객이 로그인하지 못해요 |

3. 만든 앱의 화면에서 **Client ID**를 적어 두고 **Generate a new client secret**으로 Client secret을 만들어요.

## 운영자 정하기

운영자는 GitHub 로그인 이름이 아니라 바뀌지 않는 숫자 id로 적어요.

1. 운영자마다 id를 찾아요.

   ```sh
   curl -s https://api.github.com/users/<로그인 이름> | jq .id
   ```

2. 운영자가 모두 GitHub의 2단계 인증을 켰는지 확인해요. 운영자 화면은 GitHub 로그인만으로 열려요.

운영자를 빼려면 `PDD_OPERATORS`에서 id를 지우고 [컨테이너를 지운 뒤 새로 실행해요](#환경-변수-적기).

## 환경 변수 적기

이 저장소의 `.env` 파일에 적어요. 하나라도 빠지거나 틀리면 서버가 실행되지 않고 고칠 것을 모두 알려 줘요.

| 변수 | 값 | 이미지에 정해 둔 값 |
|---|---|---|
| `PDD_URL` | 앱이 접속할 주소. `https://pdd.example` | |
| `PDD_ADMIN_URL` | 운영자가 여는 주소. `https://admin.pdd.example` | |
| `GITHUB_CLIENT_ID` | GitHub App의 Client ID | |
| `GITHUB_CLIENT_SECRET` | GitHub App에서 만든 Client secret | |
| `PDD_OPERATORS` | 운영자의 GitHub id. 여럿이면 쉼표로 나눠요 | |
| `PDD_DATA` | 데이터를 둘 폴더 | `/data` |
| `PORT` | 앱이 접속할 포트 | `3000` |
| `ADMIN_PORT` | 운영자가 여는 포트 | `3001` |

`.env`를 고치면 `docker stop nod`와 `docker rm nod`로 이전 컨테이너를 지우고 [서버 실행하기](#서버-실행하기)의 3번처럼 다시 실행해요. `docker restart`는 이전 값을 그대로 써요.

## 서버 실행하기

1. 이 저장소에서 이미지를 만들어요.

   ```sh
   docker build --tag nod .
   ```

2. 볼륨을 마운트한 폴더의 소유자를 이미지의 사용자로 바꿔요. 서버는 root가 아니라 1000번 사용자로 실행돼요.

   ```sh
   sudo chown 1000:1000 /mnt/nod
   ```

3. 서버를 실행해요. 포트는 프록시만 접속할 수 있게 이 기계에만 열어요.

   ```sh
   docker run --detach --name nod --restart unless-stopped \
     --env-file .env --volume /mnt/nod:/data \
     --publish 127.0.0.1:3000:3000 --publish 127.0.0.1:3001:3001 nod
   ```

4. 프록시에서 `https://pdd.example`을 3000번 포트로, `https://admin.pdd.example`을 3001번 포트로 보내요. 프록시는 다음을 지켜야 해요.

   - `Host` 헤더를 그대로 넘겨요. 이름이 다르면 서버가 403으로 답해요.
   - 응답을 모았다가 보내지 않고, 60초까지는 응답이 없어도 연결을 끊지 않아요.
   - 요청 본문을 20MB까지 받아요.

5. 운영자 화면은 VPN이나 정해 둔 IP에만 열어도 돼요.
6. `curl https://pdd.example/healthz`가 `OK`로 응답하는지 확인해요. 모니터링 도구에는 두 포트의 `/healthz`를 등록해요. 서버가 실행 중인지만 알려 주니, 볼륨이 깨지거나 사라지는 것은 따로 확인해요.
7. `https://admin.pdd.example`을 열어 로그인해요.

## 새 버전으로 바꾸기

한 볼륨에 서버를 두 개 실행하지 않아요. 새 서버를 먼저 실행하고 이전 서버를 끄는 배포 방식은 꺼 둬요.

1. 새 이미지를 만들어요.
2. `docker stop nod`로 이전 서버를 꺼요. 여기부터 다시 실행할 때까지 앱은 응답을 받지 못해요.
3. 볼륨의 스냅샷을 만들어요. 데이터의 형식이 바뀐 뒤에는 이전 버전이 파일을 열지 않아서, 이전 버전으로 돌아가려면 스냅샷이 필요해요.
4. `docker rm nod`로 이전 컨테이너를 지우고 [서버 실행하기](#서버-실행하기)의 3번처럼 다시 실행해요.

서버를 다시 실행하면 고객의 Mac이 자동으로 연결되고, 하던 구현도 계속해요.

## 백업하고 복원하기

1. 볼륨의 스냅샷을 날마다 만들게 해요.
2. 스냅샷을 서버를 둔 곳과 다른 곳에도 복사해요.
3. 둘 다 30일이 지나면 지워요. 운영자가 지운 조직과 사람도 그때까지는 백업에 남아요.

첫 고객을 받기 전에 복원을 한 번 해 봐요.

1. 스냅샷으로 새 볼륨을 만들어 다른 기계에 붙여요.
2. 연습용 주소를 `PDD_URL`과 `PDD_ADMIN_URL`에 적고, GitHub App의 **Callback URL**에도 추가해요.
3. [서버 실행하기](#서버-실행하기)대로 실행해요.
4. 폴더를 연결한 적이 없는 Mac이나 iPhone 시뮬레이터를 골라요. 이미 연결한 Mac으로 접속하면 연습용 서버도 그 Mac에서 PRD를 구현하고 `main`에 합쳐요.
5. 앱을 [연습용 주소에 연결해](../README.md#맥앱) 로그인하고, 프로젝트의 아이디어와 PRD가 그대로 있는지 확인해요.
6. 연습용 기계와 볼륨, 콜백 주소를 지워요.

실제로 복원하면 스냅샷 뒤에 시작한 PRD는 서버에 없어요. 아직 합치지 않은 코드는 고객이 연결한 Mac의 `~/.pdd/copies`에 그대로 남아 있어요. 다른 PRD는 스냅샷을 만들 때의 단계로 돌아와요. 합치기를 기다리던 것은 다시 합치면 이미 `main`에 있는 것을 알아보고 바로 끝나요. 그보다 앞의 단계였던 것은 다시 구현해요.

기다리던 배포는 복원한 서버를 실행하자마자 자동으로 계속돼요. 연결한 Mac은 자기가 마지막으로 배포한 것을 기록해 둬서, 그보다 오래된 앱이나 서버로 되돌리지 않아요. 그래서 배포에 실패한 앱은 새로 합친 기능을 배포할 때 함께 제출돼요. 스냅샷 뒤에 연결한 Mac을 바꿨으면 새 Mac에는 이 기록이 없어요.

볼륨의 남은 용량도 지켜봐요. 가입과 데이터의 양에 제한이 없어서 가득 찰 수 있어요.

## 맥앱 배포하기

[저장소 변수 `PDD_SERVER_URL`에 `https://pdd.example`을 적고 태그를 푸시해요](../README.md#새-버전-배포하기). 그 뒤로 내려받은 앱은 이 서버에 접속해요.
