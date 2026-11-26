import { useWindowDimensions } from "react-native";

// 기기 화면 크기에 따라 레이아웃을 자동으로 다르게 잡습니다.
// - compact: 스마트 폴더폰(예: 갤럭시 폴더2, 와이즈폰 등 3~4인치대 화면)
// - normal: 일반 스마트폰
// - large: 태블릿
//
// 화면이 좁을수록 오히려 "장식적인 여백"은 줄이고 "누르는 영역"은 더 넉넉하게 잡습니다 —
// 손 떨림이 있거나 화면이 작아 오터치가 잦은 사용자에게 유리한 방향입니다.
export function useDeviceProfile() {
  const { width } = useWindowDimensions();

  let sizeClass = "normal";
  if (width < 360) sizeClass = "compact";
  else if (width >= 600) sizeClass = "large";

  const spacing = { compact: 10, normal: 16, large: 24 }[sizeClass];
  const minTouchTarget = { compact: 56, normal: 48, large: 48 }[sizeClass];
  // 컬럼 수: 폴더폰은 무조건 1열(가로로 나란히 놓으면 글자가 너무 작아짐)
  const maxColumns = sizeClass === "compact" ? 1 : sizeClass === "large" ? 3 : 2;

  return {
    width,
    sizeClass,
    isCompact: sizeClass === "compact",
    isLarge: sizeClass === "large",
    spacing,
    minTouchTarget,
    maxColumns,
  };
}
