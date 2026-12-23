import type { Policy, Team } from '@/entities/team';
import { putPolicy } from '@/shared/api/generated/team/team';
import { UI } from '@/shared/config/ui';
import { useTeamChange } from '../model/useTeamChange';
import { TeamSection } from './TeamSection';

/** 역할마다 몇 명이 결정해야 하는지 골라요. 0명이면 그 역할은 결정하지 않아요. */
export function Policies({ team: { policies, roles, members } }: { team: Team }) {
  const { mutate, error } = useTeamChange();
  const change = ({ kind, needs }: Policy, role: string, count: number): void => {
    const others = needs.filter((need) => need.role !== role);
    mutate(() => putPolicy(kind, { needs: count ? [...others, { role, count }] : others }));
  };
  return (
    <TeamSection title={UI.team.policies} hint={UI.team.policiesHint} error={error}>
      <ul>
        {policies.map((policy) => (
          <li key={policy.kind}>
            <strong className="team-name">{UI.team.kinds[policy.kind]}</strong>
            <span className="team-roles">
              {roles.map(({ id, label }) => {
                const able = members.filter((member) => member.roles.includes(id)).length;
                return (
                  <label key={id} className="fm-button">
                    {label}
                    <select
                      value={policy.needs.find(({ role }) => role === id)?.count ?? 0}
                      onChange={({ target }) => change(policy, id, Number(target.value))}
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
    </TeamSection>
  );
}
