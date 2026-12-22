import { UI } from '@/shared/config/ui';
import { useTheme } from '../model/useTheme';

export function ThemeButton() {
  const [dark, toggle] = useTheme();
  return (
    <button type="button" className="fm-chip" onClick={toggle}>
      {dark ? UI.themeLight : UI.themeDark}
    </button>
  );
}
