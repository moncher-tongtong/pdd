import type { Team } from '@/entities/team';
import { putIdeaQuorum } from '@/shared/api/generated/team/team';
import { UI } from '@/shared/config/ui';
import { useTeamChange } from '../model/useTeamChange';
import { TeamSection } from './TeamSection';

export function IdeaQuorum({ team: { ideaQuorum, members } }: { team: Team }) {
  const { mutate, isPending, error } = useTeamChange();
  const change = (count: number): void => mutate(() => putIdeaQuorum({ count }));
  return (
    <TeamSection title={UI.team.ideaQuorum} hint={UI.team.ideaQuorumHint} saving={isPending} error={error}>
      <label className="fm-button team-quorum">
        {UI.team.ideaQuorumLabel}
        <select value={ideaQuorum} onChange={({ target }) => change(Number(target.value))}>
          {members.map((member, index) => (
            <option key={member.id} value={index + 1}>
              {UI.team.people(index + 1)}
            </option>
          ))}
        </select>
      </label>
    </TeamSection>
  );
}
