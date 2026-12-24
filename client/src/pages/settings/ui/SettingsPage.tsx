import { useTeam } from '@/entities/team';
import { IdeaQuorum, Members, Policies, Roles } from '@/features/edit-team';
import { SignOut } from '@/features/sign-in';
import { Loading } from '@/shared/ui/Loading';

/** 누가 어떤 역할을 맡고, 어느 역할이 무엇을 결정하는지 정해요. */
export function SettingsPage() {
  const { data: team, error, isPending } = useTeam();
  return (
    <div className="team-page">
      {error instanceof Error && <p role="alert">{error.message}</p>}
      {isPending && <Loading />}
      {team && (
        <>
          {team.locked && <p className="fm-muted">{team.locked}</p>}
          {team.short.map((shortage) => (
            <p key={shortage} role="alert">
              {shortage}
            </p>
          ))}
          <fieldset className="team-form" disabled={Boolean(team.locked)}>
            <Members team={team} />
            <Roles team={team} />
            <IdeaQuorum team={team} />
            <Policies team={team} />
          </fieldset>
        </>
      )}
      <SignOut />
    </div>
  );
}
