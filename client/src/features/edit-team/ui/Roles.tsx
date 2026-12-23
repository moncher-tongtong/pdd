import { Trash2 } from 'lucide-react';
import type { SubmitEvent } from 'react';
import type { Team } from '@/entities/team';
import { deleteRole, postRole, putRole } from '@/shared/api/generated/team/team';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { useTeamChange } from '../model/useTeamChange';
import { NameInput } from './NameInput';
import { TeamSection } from './TeamSection';

export function Roles({ team: { roles } }: { team: Team }) {
  const { mutate, isPending, error } = useTeamChange();
  const add = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const label = new FormData(form).get('label') as string;
    mutate(() => postRole({ label }), { onSuccess: () => form.reset() });
  };
  return (
    <TeamSection title={UI.team.roles} hint={UI.team.rolesHint} saving={isPending} error={error}>
      <ul>
        {roles.map(({ id, label }) => (
          <li key={id}>
            <NameInput
              label={UI.team.role}
              value={label}
              onSave={(next) => mutate(() => putRole(id, { label: next }))}
            />
            <IconButton
              icon={Trash2}
              label={UI.team.remove(label)}
              onClick={() => mutate(() => deleteRole(id))}
            />
          </li>
        ))}
      </ul>
      <form className="team-add" aria-label={UI.team.addRole} onSubmit={add}>
        <input name="label" required aria-label={UI.team.role} placeholder={UI.team.rolePlaceholder} />
        <button className="fm-button">{UI.team.addRole}</button>
      </form>
    </TeamSection>
  );
}
