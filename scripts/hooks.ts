// npm ci 뒤에 저장소의 깃 훅을 켠다. 워크트리마다 자기 폴더의 .githooks를 쓰도록 상대 경로로 둔다.
import { execFileSync } from "node:child_process";
try { execFileSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "ignore" }); } catch { /* 깃 저장소가 아닌 곳에서는 할 일이 없다 */ }
