import type { Team } from '../team/entities/team.entity.js';
import type { Grade, Project, Standing, Workspace } from './entities/directory.entity.js';

const gradeIn = (members: { id: string; manages: boolean }[], person: string): Grade | undefined => {
  const seat = members.find(({ id }) => id === person);
  return seat && (seat.manages ? 'manager' : 'member');
};

export const standingOf = (person: string, workspace: Workspace, team: Team): Standing => ({
  workspace: gradeIn(workspace.members, person),
  project: gradeIn(team.members, person),
});

/** 프로젝트가 있는 줄 알아도 되는지예요. */
export const knows = (
  { workspace, project }: Standing,
  { private: closed }: Pick<Project, 'private'>,
): boolean => project !== undefined || workspace === 'manager' || (workspace === 'member' && !closed);

/** 들어가면 무엇이 되는지예요. 들어갈 수 없거나 들어가도 달라지지 않으면 없어요. */
export function entersAs(standing: Standing, project: Pick<Project, 'private'>): Grade | undefined {
  if (standing.workspace === 'manager') return standing.project === 'manager' ? undefined : 'manager';
  return !standing.project && knows(standing, project) ? 'member' : undefined;
}

/** 안을 보지 않고도 정하는 것을 정할 수 있는지예요. 프로젝트의 이름과 누가 볼 수 있는지, 보관할지예요. */
export const settles = ({ workspace, project }: Standing): boolean =>
  workspace === 'manager' || project === 'manager';

/** Mac을 잇거나 끊을 수 있는지예요. 이은 사람이 프로젝트에 들어가 있어야 그 Mac이 일할 수 있어요. */
export const links = ({ project }: Standing): boolean => project === 'manager';

/** 옮기면 볼 수 있는 사람이 바뀌어서, 지금 있는 곳과 옮길 곳을 모두 관리해야 해요. */
export const moves = (from: Standing, to: Standing): boolean =>
  from.workspace === 'manager' && to.workspace === 'manager';
