/** 고친 뒤 Enter를 누르거나 다른 곳을 누르면 저장해요. */
export function NameInput({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  return (
    <input
      className="team-name"
      aria-label={label}
      defaultValue={value}
      onKeyDown={({ key, currentTarget }) => key === 'Enter' && currentTarget.blur()}
      onBlur={({ currentTarget }) => currentTarget.value !== value && onSave(currentTarget.value)}
    />
  );
}
