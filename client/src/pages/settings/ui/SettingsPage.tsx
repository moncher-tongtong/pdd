import { useTeam } from '@/entities/team';
import { IdeaQuorum, Members, Policies, Roles } from '@/features/edit-team';

/** 누가 어떤 역할을 맡고, 어느 역할이 무엇을 결정하는지 정해요. */
export function SettingsPage() {
  const { data: team, error } = useTeam();
  return (
    <div className="team-page">
      {error instanceof Error && <p role="alert">{error.message}</p>}
      {team && (
        <>
          <Members team={team} />
          <Roles team={team} />
          <IdeaQuorum team={team} />
          <Policies team={team} />
        </>
      )}
    </div>
  );
}
