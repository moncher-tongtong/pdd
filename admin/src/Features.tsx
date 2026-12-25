import { useId, useState } from 'react';
import { putOrganizationSwitch, putSwitch, useGetOrganizations, useGetSwitches } from './api/admin';
import type { AdminOrganizationDto, AdminSwitchDto } from './api/admin';
import { ChangeDialog } from './Changes';
import type { Question } from './Changes';
import { isFound, Search } from './Search';

export const stateText = (isOn: boolean): string => (isOn ? '켬' : '끔');

/** 끄고 켤 수 있는 기능이에요. 무엇이 있는지와 무엇을 하는지는 모두 서버가 알려 줘요. */
export function Features() {
  const { data: switches, error: switchesError } = useGetSwitches();
  const { data: organizations, error: organizationsError } = useGetOrganizations();
  const error = switchesError ?? organizationsError;
  return (
    <>
      <h1>기능</h1>
      {error && <p role="alert">{error.message}</p>}
      {switches?.map((feature) => (
        <Feature key={feature.id} {...feature} organizations={organizations} />
      ))}
    </>
  );
}

function Feature({
  id,
  label,
  guide,
  isOn,
  overrides,
  organizations,
}: AdminSwitchDto & { organizations?: AdminOrganizationDto[] }) {
  const titleId = useId();
  /** 누른 때의 물음을 그대로 들고 있어서, 묻는 사이에 다른 운영자가 먼저 바꿔도 끄려던 것이 켜는 것으로 바뀌지 않아요. */
  const [question, setQuestion] = useState<Question>();
  const kept = overrides.length
    ? `따로 설정한 조직 ${overrides.length}곳은 바뀌지 않아요.`
    : '따로 설정한 조직이 없어서 모든 조직에서 바뀌어요.';
  const everyone: Question = {
    title: `${label} 기능을 전체 조직에서 ${isOn ? '끌까요' : '켤까요'}?`,
    effect: `${isOn ? '다시 켤 때까지 고객이 쓸 수 없어요.' : '고객이 다시 쓸 수 있어요.'} ${kept}`,
    action: isOn ? '끄기' : '켜기',
    send: (reason) => putSwitch(id, { isOn: !isOn, reason }),
  };
  return (
    <section aria-labelledby={titleId}>
      <div>
        <h2 id={titleId}>{label}</h2>
        <p>{guide}</p>
      </div>
      <div>
        <ul>
          <li>
            <span className="name">전체 조직</span>
            <State isOn={isOn} />
            <button
              aria-label={`${label} 전체 조직에서 ${everyone.action}`}
              onClick={() => setQuestion(everyone)}
            >
              {everyone.action}
            </button>
          </li>
          {overrides.map(({ organization, isOn: isOnThere }) => {
            const managers = organizations?.find((each) => each.id === organization.id)?.managers.join(', ');
            const name = managers ? `${organization.name} (${managers})` : organization.name;
            return (
              <li key={organization.id}>
                <span>
                  {organization.name} <small>{managers}</small>
                </span>
                <State isOn={isOnThere} />
                <button
                  aria-label={`${name} ${label} 전체 설정 따르기`}
                  onClick={() =>
                    setQuestion({
                      title: `${name} 조직의 ${label} 기능이 전체 설정을 따르게 할까요?`,
                      effect: `전체 설정을 바꾸면 이 조직도 함께 바뀌어요. 지금은 전체 설정이 ${isOn ? '켜져' : '꺼져'} 있어요.`,
                      action: '전체 설정 따르기',
                      send: (reason) => putOrganizationSwitch(id, organization.id, { isOn: null, reason }),
                    })
                  }
                >
                  전체 설정 따르기
                </button>
              </li>
            );
          })}
        </ul>
        <button
          aria-label={`${label} 한 조직만 따로 설정하기`}
          onClick={() =>
            setQuestion({
              title: `${label} 기능을 한 조직만 따로 설정할까요?`,
              effect: '전체 설정을 나중에 바꿔도 이 조직은 그대로예요.',
              action: '설정하기',
              fields: <OrganizationFields />,
              send: async (reason, fields) => {
                const organization = fields.get('organization');
                if (typeof organization !== 'string') throw new Error('조직을 골라 주세요.');
                await putOrganizationSwitch(id, organization, { isOn: fields.get('isOn') === 'on', reason });
              },
            })
          }
        >
          한 조직만 따로 설정하기
        </button>
      </div>
      {question && <ChangeDialog {...question} onClose={() => setQuestion(undefined)} />}
    </section>
  );
}

function State({ isOn }: { isOn: boolean }) {
  return isOn ? <span>{stateText(isOn)}</span> : <strong className="off">{stateText(isOn)}</strong>;
}

/** 어느 조직에서 켜거나 끌지 골라요. 이름이 같은 조직이 있을 수 있어서 관리자를 함께 보여 줘요. */
function OrganizationFields() {
  const { data: organizations, error } = useGetOrganizations();
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<string>();
  /** 고른 조직은 찾는 말에 맞지 않아도 남겨서, 무엇을 골랐는지 보이고 고른 것이 풀리지도 않아요. */
  const listed = organizations?.filter(
    ({ id, name, managers }) => id === picked || isFound(`${name} ${managers.join(', ')}`, typed),
  );
  return (
    <>
      <fieldset>
        <legend>조직</legend>
        <Search label="조직 검색" typed={typed} onType={setTyped} />
        {error && <p role="alert">{error.message}</p>}
        <div className="picks">
          {listed?.length === 0 && <p>검색 결과가 없어요.</p>}
          {listed?.map(({ id, name, managers }) => (
            <label key={id}>
              <input type="radio" name="organization" value={id} onChange={() => setPicked(id)} />
              <span>
                {name} <small>{managers.join(', ')}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>이 조직에서</legend>
        <div className="choices">
          <label>
            <input type="radio" name="isOn" value="on" required />
            켜기
          </label>
          <label>
            <input type="radio" name="isOn" value="off" required />
            끄기
          </label>
        </div>
      </fieldset>
    </>
  );
}
