// 막히거나 비었을 때 화면에 뜨는 글. main.ts와 view.ts가 여기 것만 쓴다.
const day = (iso: string) => `${+iso.slice(5, 7)}월 ${+iso.slice(8)}일`;
export const notice = {
  /** 새 주의 답을 API에서 받지 못했다 */
  stale: (week: string, late: number) => `새 주의 답을 아직 받지 못했습니다(${late}일 늦음). 지금 보이는 것은 ${day(week)} 주에 잰 지난 자료예요.`,
  /** 글꼴이나 코드가 늦게 온다 */
  slow: "연결이 느린 것 같아요. 글꼴을 받는 중이라 조금 더 걸립니다.",
  broken: "미리 보기를 만들지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.",
  offline: "인터넷이 끊겼습니다. 이미 뜬 주제는 계속 만들 수 있어요.",
  /** 결과가 비었다 */
  noVideo: (label: string, weeks: number) => `${label} 답에서는 ${weeks}주 동안 영상을 근거로 든 AI가 없었습니다.`,
  noTopic: "이번 주에는 1등을 댄 AI가 모자라 만들 수 있는 주제가 없습니다. 다음 월요일에 새 답이 들어옵니다.",
  notUrl: "유튜브 영상 주소가 아닙니다. youtube.com/shorts/… 나 youtu.be/… 로 시작하는 주소를 넣어 주세요.",
  noScript: "영상을 만들려면 자바스크립트를 켜 주세요. AI들이 한 답은 아래에서 그대로 볼 수 있습니다.",
};
