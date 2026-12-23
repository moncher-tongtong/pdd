/** 고친 뒤 Enter를 누르거나 다른 곳을 누르면 저장해요. */
export function NameInput({
  label,
  value,
  onSave,
  className = 'team-name',
}: {
  label: string;
  value: string;
  onSave: (value: string) => void;
  className?: string;
}) {
  return (
    <input
      className={className}
      aria-label={label}
      defaultValue={value}
      onKeyDown={({ key, currentTarget }) => key === 'Enter' && currentTarget.blur()}
      onBlur={({ currentTarget }) => currentTarget.value !== value && onSave(currentTarget.value)}
    />
  );
}
