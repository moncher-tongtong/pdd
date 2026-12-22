import { Moon, Sun } from 'lucide-react';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { useTheme } from '../model/useTheme';

export function ThemeButton() {
  const [dark, toggle] = useTheme();
  return <IconButton icon={dark ? Sun : Moon} label={dark ? UI.themeLight : UI.themeDark} onClick={toggle} />;
}
