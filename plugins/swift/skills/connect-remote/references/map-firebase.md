# 맵에 Firebase 잇기

Nod가 프로젝트에 이은 앱 폴더의 `mise.local.toml`에서 아래 값을 보고 Firebase를 읽어요. 키 파일과 `gcloud` 로그인도 그 폴더가 있는 Mac에 둬요. 값을 바꿔도 Nod를 다시 켜지 않아요.

1. 사용자에게 Firebase 프로젝트 ID와 GA4 속성 ID(숫자)를 받아요. 지어내지 않아요.
2. 읽을 권한을 사용자가 준비해요. 둘 중 하나예요.
   - 서비스 계정: Firebase 프로젝트에서 서비스 계정에 `roles/firebaseremoteconfig.viewer`를 주고, GA4 속성의 액세스 관리에서 그 이메일을 뷰어로 더해요. 키 JSON은 저장소 밖에 둬요.
   - 본인 계정: `gcloud auth application-default login --scopes=https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/firebase.remoteconfig,https://www.googleapis.com/auth/analytics.readonly`를 돌리고 `gcloud auth application-default set-quota-project <프로젝트 ID>`로 할당량 프로젝트를 정해요.
   - 어느 쪽이든 그 프로젝트에 Firebase Remote Config API와 Google Analytics Data API가 켜져 있어야 해요.
3. 이은 앱 폴더의 커밋하지 않는 `mise.local.toml`에 적어요. 본인 계정으로 로그인했으면 `GOOGLE_APPLICATION_CREDENTIALS`는 빼요.

```toml
[env]
FIREBASE_PROJECT_ID = "<프로젝트 ID>"
GA4_PROPERTY_ID = "<속성 ID>"
GOOGLE_APPLICATION_CREDENTIALS = "<키 JSON 경로>"
```

맵에서 기능을 고르면 그 기능이 쓰는 플래그의 원격 상태와 지난 7일의 이벤트 지표가 코드의 자리와 함께 보여요. 읽지 못하면 그 까닭이 같은 자리에 나와요. 코드에서 쓰지 않는 원격 플래그는 `GET /api/flags`의 `stale`에 나와요.
