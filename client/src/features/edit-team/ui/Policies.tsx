import { Trash2 } from 'lucide-react';
import type { SubmitEvent } from 'react';
import type { Policy, Team } from '@/entities/team';
import { deletePolicy, postPolicy, putPolicy } from '@/shared/api/generated/team/team';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { useTeamChange } from '../model/useTeamChange';
import { NameInput } from './NameInput';
import { TeamSection } from './TeamSection';

/** 어떤 일을 넘기고 역할마다 몇 명이 결정하는지 정해요. 0명이면 그 역할은 결정하지 않아요. */
export function Policies({ team: { policies, roles, members } }: { team: Team }) {
  const { mutate, isPending, error } = useTeamChange();
  const save = ({ id, ...policy }: Policy, change: Partial<Policy>): void =>
    mutate(() => putPolicy(id, { ...policy, ...change }));
  const choose = (policy: Policy, role: string, count: number): void => {
    const others = policy.needs.filter((need) => need.role !== role);
    save(policy, { needs: count ? [...others, { role, count }] : others });
  };
  const add = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const { label, when, role } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    mutate(() => postPolicy({ label, when, needs: [{ role, count: 1 }] }), { onSuccess: () => form.reset() });
  };
  return (
    <TeamSection title={UI.team.policies} hint={UI.team.policiesHint} saving={isPending} error={error}>
      <ul>
        {policies.map((policy) => (
          <li key={policy.id} className="team-policy">
            <NameInput
              label={UI.team.policy}
              value={policy.label}
              onSave={(label) => save(policy, { label })}
            />
            <IconButton
              icon={Trash2}
              label={UI.team.remove(policy.label)}
              onClick={() => mutate(() => deletePolicy(policy.id))}
            />
            <NameInput
              className="team-when"
              label={UI.team.when}
              value={policy.when}
              onSave={(when) => save(policy, { when })}
            />
            <span className="team-roles">
              {roles.map(({ id, label }) => {
                const able = members.filter((member) => member.roles.includes(id)).length;
                return (
                  <label key={id} className="fm-button">
                    {label}
                    <select
                      value={policy.needs.find(({ role }) => role === id)?.count ?? 0}
                      onChange={({ target }) => choose(policy, id, Number(target.value))}
                    >
                      {Array.from({ length: able + 1 }, (_, count) => (
                        <option key={count} value={count}>
                          {UI.team.people(count)}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <form className="team-add" aria-label={UI.team.addPolicy} onSubmit={add}>
        <input name="label" required aria-label={UI.team.policy} placeholder={UI.team.policyPlaceholder} />
        <input
          name="when"
          required
          className="team-when"
          aria-label={UI.team.when}
          placeholder={UI.team.whenPlaceholder}
        />
        <label className="fm-button team-quorum">
          {UI.team.decider}
          <select name="role">
            {roles.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="fm-button">{UI.team.addPolicy}</button>
      </form>
    </TeamSection>
  );
}
