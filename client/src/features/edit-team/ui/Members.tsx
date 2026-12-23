import { Trash2 } from 'lucide-react';
import type { SubmitEvent } from 'react';
import type { Member, Team } from '@/entities/team';
import { deleteMember, postMember, putMember } from '@/shared/api/generated/team/team';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { useTeamChange } from '../model/useTeamChange';
import { NameInput } from './NameInput';
import { TeamSection } from './TeamSection';

export function Members({ team: { members, roles, me } }: { team: Team }) {
  const { mutate, isPending, error } = useTeamChange();
  const add = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const [name, email] = [values.get('name') as string, values.get('email') as string];
    mutate(() => postMember({ name, email, roles: [] }), { onSuccess: () => form.reset() });
  };
  const edit = ({ id, name, email, roles: held }: Member, change: Partial<Member>): void =>
    mutate(() => putMember(id, { name, email, roles: held, ...change }));
  return (
    <TeamSection title={UI.team.members} hint={UI.team.membersHint} saving={isPending} error={error}>
      <ul>
        {members.map((member) => (
          <li key={member.id}>
            <NameInput label={UI.team.name} value={member.name} onSave={(name) => edit(member, { name })} />
            <span className="fm-muted team-email">{member.email ?? (member.id === me && UI.team.owner)}</span>
            <span className="team-roles" role="group" aria-label={UI.team.rolesOf(member.name)}>
              {roles.map(({ id, label }) => {
                const held = member.roles.includes(id);
                const next = held ? member.roles.filter((role) => role !== id) : [...member.roles, id];
                return (
                  <button
                    key={id}
                    className="fm-button"
                    aria-pressed={held}
                    onClick={() => edit(member, { roles: next })}
                  >
                    {label}
                  </button>
                );
              })}
            </span>
            {member.id !== me && (
              <IconButton
                icon={Trash2}
                label={UI.team.remove(member.name)}
                onClick={() => mutate(() => deleteMember(member.id))}
              />
            )}
          </li>
        ))}
      </ul>
      <form className="team-add" aria-label={UI.team.addMember} onSubmit={add}>
        <input name="name" required aria-label={UI.team.name} placeholder={UI.team.name} />
        <input name="email" type="email" aria-label={UI.team.email} placeholder={UI.team.email} />
        <button className="fm-button">{UI.team.addMember}</button>
      </form>
    </TeamSection>
  );
}
