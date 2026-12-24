/** 찾을 말을 적는 칸이에요. */
export function Search({
  label,
  typed,
  onType,
}: {
  label: string;
  typed: string;
  onType: (typed: string) => void;
}) {
  return (
    <input
      type="search"
      aria-label={label}
      placeholder="찾기"
      value={typed}
      onChange={(event) => onType(event.target.value)}
    />
  );
}

/** 찾으려고 적은 말이 글에 들었는지예요. 대소문자와 앞뒤의 빈칸은 보지 않아요. */
export const isFound = (text: string, typed: string): boolean =>
  text.toLowerCase().includes(typed.trim().toLowerCase());
