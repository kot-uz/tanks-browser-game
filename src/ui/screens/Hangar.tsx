import { useState } from 'preact/hooks';
import type { TankStats } from '../../game/types';
import { loc, num, t } from '../../i18n';
import { EQUIPMENT, EQUIPMENT_SLOTS, type EquipmentId } from '../../meta/data/equipment';
import { CONSUMABLES, CONSUMABLE_MAX, shellPrice } from '../../meta/data/shop';
import { getTank } from '../../meta/data/tanks';
import {
  MODULE_TYPES,
  type ModuleType,
  type TankData,
  type TankModule,
} from '../../meta/data/types';
import {
  CREW_MAX_LEVEL,
  CREW_SKILLS,
  buildSpec,
  computeStats,
  installedGun,
} from '../../meta/loadout';
import {
  canResearchModuleOrder,
  crewPoints,
  crewXpPerPoint,
  isModuleOwned,
  isModuleResearched,
  modulesOf,
  mountEquipment,
  mountModule,
  researchModule,
  selectTank,
  setAmmo,
  setConsumable,
  trainCrew,
  type ActionResult,
} from '../../meta/techtree';
import { ConsumableIcon } from '../game/Hud';
import {
  ClassBadge,
  CreditsIcon,
  TankPreview,
  TopBar,
  XpIcon,
  errorText,
  roman,
  showToast,
} from '../common';
import type { Navigate } from '../routes';
import { updateProfile, useStore } from '../store';

type Tab = 'modules' | 'equipment' | 'ammo' | 'crew';

function act(fn: () => ActionResult): void {
  const r = updateProfile(fn);
  if (!r.ok) showToast(errorText(r.error));
}

export function StatsTable({ stats, compare }: { stats: TankStats; compare?: TankStats }) {
  const dpm = (s: TankStats) =>
    Math.round((s.damage * s.barrels * (s.barrels === 2 ? 0.6 : 1) * 60) / s.reload);
  const row = (label: string, value: string, a?: number, b?: number, lowerIsBetter = false) => {
    let cls = '';
    if (a !== undefined && b !== undefined && a !== b)
      cls = a > b !== lowerIsBetter ? 'up' : 'down';
    return (
      <>
        <dt>{label}</dt>
        <dd class={cls}>{value}</dd>
      </>
    );
  };
  const c = compare;
  return (
    <dl class="stat-list">
      {row(t('stat.hp'), num(stats.hp), stats.hp, c?.hp)}
      {row(
        t('stat.armor'),
        `${stats.armor.front} / ${stats.armor.side} / ${stats.armor.rear} ${t('unit.mm')}`,
        stats.armor.front + stats.armor.side,
        c ? c.armor.front + c.armor.side : undefined,
      )}
      {row(
        t('stat.damage'),
        stats.barrels === 2 ? `2 × ${Math.round(stats.damage * 0.6)}` : num(stats.damage),
        stats.damage,
        c?.damage,
      )}
      {row(
        t('stat.penetration'),
        `${stats.penetration} ${t('unit.mm')}`,
        stats.penetration,
        c?.penetration,
      )}
      {row(
        t('stat.reload'),
        `${stats.reload.toFixed(2)} ${t('unit.s')}`,
        stats.reload,
        c?.reload,
        true,
      )}
      {row(t('stat.dpm'), num(dpm(stats)), dpm(stats), c ? dpm(c) : undefined)}
      {row(t('stat.shellSpeed'), num(stats.shellSpeed), stats.shellSpeed, c?.shellSpeed)}
      {row(t('stat.speed'), stats.speed.toFixed(1), stats.speed, c?.speed)}
    </dl>
  );
}

function moduleSummary(m: TankModule): string {
  switch (m.type) {
    case 'gun':
      return `${m.barrels === 2 ? '2 × ' : ''}${m.damage} / ${m.penetration} ${t('unit.mm')} / ${m.reload} ${t('unit.s')}`;
    case 'turret':
      return m.style === 'none'
        ? '-'
        : `+${m.hp} HP, +${m.armor.front}/${m.armor.side} ${t('unit.mm')}`;
    case 'engine':
      return `${m.power} hp`;
    case 'suspension':
      return m.hp > 0 ? `+${m.hp} HP` : '-';
  }
}

function ModulesTab({ tank }: { tank: TankData }) {
  const { profile } = useStore();
  const owned = profile.tanks[tank.id]!;
  const xp = profile.tankXp[tank.id] ?? 0;
  return (
    <div class="modules">
      <p class="hint">
        {t('tree.tankXp', { n: num(xp) })} · <XpIcon free /> {num(profile.freeXp)}
      </p>
      {MODULE_TYPES.map((type: ModuleType) => {
        const mods = modulesOf(tank, type);
        if (
          mods.length <= 1 &&
          type === 'turret' &&
          mods[0]?.type === 'turret' &&
          mods[0].style === 'none'
        )
          return null;
        return (
          <section key={type} class="module-group">
            <h3>{t(`module.${type}`)}</h3>
            {mods.map((m) => {
              const installed = owned.config[type] === m.level;
              const researched = isModuleResearched(profile, m);
              const ownedMod = isModuleOwned(profile, m);
              const orderOk = canResearchModuleOrder(profile, tank, m);
              const preview = { ...owned.config, [type]: m.level };
              const delta = computeStats(tank, preview);
              const current = computeStats(tank, owned.config);
              return (
                <div key={m.id} class={installed ? 'module module--installed' : 'module'}>
                  <div class="module__info">
                    <div class="module__name">{loc(m.name)}</div>
                    <div class="module__desc">{moduleSummary(m)}</div>
                    {!installed && researched && delta.hp !== current.hp && (
                      <div class="module__delta">
                        HP {delta.hp > current.hp ? '+' : ''}
                        {delta.hp - current.hp}
                      </div>
                    )}
                  </div>
                  <div class="module__action">
                    {installed ? (
                      <span class="badge">✓</span>
                    ) : researched ? (
                      <button
                        type="button"
                        class="btn btn--small"
                        onClick={() => act(() => mountModule(profile, tank.id, m.id))}
                      >
                        {ownedMod ? (
                          t('common.install')
                        ) : (
                          <>
                            <CreditsIcon /> {num(m.price)}
                          </>
                        )}
                      </button>
                    ) : orderOk ? (
                      <button
                        type="button"
                        class="btn btn--small btn--research"
                        onClick={() => act(() => researchModule(profile, tank.id, m.id))}
                      >
                        <XpIcon /> {num(m.xp)}
                      </button>
                    ) : (
                      <span class="badge badge--locked">🔒</span>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

function EquipmentTab({ tank }: { tank: TankData }) {
  const { profile } = useStore();
  const eq = profile.tanks[tank.id]!.config.equipment;
  const firstEmpty = eq.findIndex((e) => e === null);
  return (
    <div>
      <div class="eq-slots">
        {Array.from({ length: EQUIPMENT_SLOTS }, (_, i) => {
          const id = eq[i] ?? null;
          const data = id ? EQUIPMENT.find((e) => e.id === id) : null;
          return (
            <button
              key={i}
              type="button"
              class={id ? 'eq-slot eq-slot--full' : 'eq-slot'}
              onClick={() => id && act(() => mountEquipment(profile, tank.id, i, null))}
              title={id ? t('common.remove') : t('common.empty')}
            >
              <span class="eq-slot__n">{t('hangar.slot', { n: i + 1 })}</span>
              <span>{data ? loc(data.name) : t('common.empty')}</span>
              {id && <span class="eq-slot__x">×</span>}
            </button>
          );
        })}
      </div>
      <div class="eq-list">
        {EQUIPMENT.map((e) => {
          const mounted = eq.includes(e.id);
          const stock = profile.equipmentStock[e.id] ?? 0;
          return (
            <div key={e.id} class="module">
              <div class="module__info">
                <div class="module__name">{loc(e.name)}</div>
                <div class="module__desc">{loc(e.description)}</div>
                {stock > 0 && <div class="module__delta">{t('hangar.inStock', { n: stock })}</div>}
              </div>
              <div class="module__action">
                {mounted ? (
                  <span class="badge">✓</span>
                ) : (
                  <button
                    type="button"
                    class="btn btn--small"
                    disabled={firstEmpty < 0}
                    onClick={() =>
                      act(() => mountEquipment(profile, tank.id, firstEmpty, e.id as EquipmentId))
                    }
                  >
                    {stock > 0 ? (
                      t('common.install')
                    ) : (
                      <>
                        <CreditsIcon /> {num(e.price)}
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stepper({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div class="stepper">
      <button
        type="button"
        class="icon-btn"
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span class="stepper__value">
        {value}/{max}
      </span>
      <button
        type="button"
        class="icon-btn"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

function AmmoTab({ tank }: { tank: TankData }) {
  const { profile } = useStore();
  const owned = profile.tanks[tank.id]!;
  const gun = installedGun(tank, owned.config);
  const kinds = (['apcr', 'he', 'cp'] as const).filter((k) => gun.ammoCapacity[k] > 0);
  return (
    <div>
      <h3>{t('hangar.ammo')}</h3>
      <p class="hint">{t('hangar.ammoHint')}</p>
      {kinds.map((k) => (
        <div key={k} class="module">
          <div class="module__info">
            <div class="module__name">
              {t(`shell.${k}`)} - {t(`shellName.${k}`)}
            </div>
            <div class="module__desc">
              {t(`shellDesc.${k}`)} · <CreditsIcon /> {shellPrice(k, tank.tier)}
            </div>
          </div>
          <Stepper
            value={owned.config.ammo[k]}
            max={gun.ammoCapacity[k]}
            onChange={(v) => act(() => setAmmo(profile, tank.id, k, v))}
          />
        </div>
      ))}
      <h3>{t('hangar.consumables')}</h3>
      <p class="hint">{t('hangar.consumablesHint')}</p>
      {CONSUMABLES.map((c) => (
        <div key={c.id} class="module">
          <div class="module__icon">
            <ConsumableIcon kind={c.id} />
          </div>
          <div class="module__info">
            <div class="module__name">{loc(c.name)}</div>
            <div class="module__desc">
              {t(`consDesc.${c.id}`)} · <CreditsIcon /> {c.price}
            </div>
          </div>
          <Stepper
            value={owned.consumables[c.id]}
            max={CONSUMABLE_MAX}
            onChange={(v) => act(() => setConsumable(profile, tank.id, c.id, v))}
          />
        </div>
      ))}
    </div>
  );
}

function CrewTab({ tank }: { tank: TankData }) {
  const { profile } = useStore();
  const owned = profile.tanks[tank.id]!;
  const pts = crewPoints(profile, tank.id);
  return (
    <div>
      <p class="hint">{t('hangar.crewHint', { xp: num(crewXpPerPoint(tank.tier)) })}</p>
      <p>
        <b>{t('hangar.crewPoints', { n: pts.free })}</b>
      </p>
      {CREW_SKILLS.map((s) => {
        const lvl = owned.config.crew[s] ?? 0;
        return (
          <div key={s} class="module">
            <div class="module__info">
              <div class="module__name">{t(`crew.${s}`)}</div>
              <div class="module__desc">{t(`crewDesc.${s}`)}</div>
              <div class="pips">
                {Array.from({ length: CREW_MAX_LEVEL }, (_, i) => (
                  <span key={i} class={i < lvl ? 'pip pip--on' : 'pip'} />
                ))}
              </div>
            </div>
            <button
              type="button"
              class="icon-btn"
              disabled={pts.free <= 0 || lvl >= CREW_MAX_LEVEL}
              onClick={() => act(() => trainCrew(profile, tank.id, s))}
              aria-label="+"
            >
              +
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function Hangar({ go }: { go: Navigate }) {
  const { profile } = useStore();
  const [tab, setTab] = useState<Tab>('modules');
  const tank = getTank(profile.currentTank);
  const owned = profile.tanks[tank.id];
  if (!owned) return null;
  const spec = buildSpec(tank, owned.config);
  const ownedIds = Object.keys(profile.tanks).sort((a, b) => {
    const ta = getTank(a);
    const tb = getTank(b);
    return ta.nation.localeCompare(tb.nation) || ta.tier - tb.tier;
  });

  return (
    <main class="page">
      <TopBar title={t('hangar.title')} onBack={() => go({ name: 'menu' })}>
        <button
          type="button"
          class="btn btn--small btn--secondary hide-narrow"
          onClick={() => go({ name: 'tree', nation: tank.nation })}
        >
          {t('menu.techTree')}
        </button>
      </TopBar>
      <div class="page__content hangar">
        <section class="hangar__main panel">
          <div class="hangar__head">
            <TankPreview spec={spec} size={112} />
            <div>
              <h2 class="hangar__name">
                {roman(tank.tier)} {loc(tank.name)}
              </h2>
              <div class="hangar__meta">
                <ClassBadge cls={tank.cls} /> {t(`class.${tank.cls}`)} ·{' '}
                {t(`nation.${tank.nation}`)}
              </div>
              <p class="hangar__desc">{loc(tank.description)}</p>
            </div>
          </div>
          <h3>{t('hangar.stats')}</h3>
          <StatsTable stats={spec.stats} />
          <div class="row-buttons">
            <button
              type="button"
              class="btn btn--secondary show-narrow"
              onClick={() => go({ name: 'tree', nation: tank.nation })}
            >
              {t('menu.techTree')}
            </button>
            <button type="button" class="btn" onClick={() => go({ name: 'campaign' })}>
              {t('hangar.toBattle')}
            </button>
          </div>
        </section>
        <section class="hangar__side panel">
          <div class="tabs" role="tablist">
            {(['modules', 'equipment', 'ammo', 'crew'] as Tab[]).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                class={tab === k ? 'tab tab--active' : 'tab'}
                onClick={() => setTab(k)}
              >
                {t(`hangar.${k}`)}
              </button>
            ))}
          </div>
          {tab === 'modules' && <ModulesTab tank={tank} />}
          {tab === 'equipment' && <EquipmentTab tank={tank} />}
          {tab === 'ammo' && <AmmoTab tank={tank} />}
          {tab === 'crew' && <CrewTab tank={tank} />}
        </section>
      </div>
      <nav class="carousel" aria-label={t('hangar.myTanks')}>
        {ownedIds.map((id) => {
          const td = getTank(id);
          const o = profile.tanks[id]!;
          return (
            <button
              key={id}
              type="button"
              class={id === tank.id ? 'carousel__item carousel__item--active' : 'carousel__item'}
              onClick={() => act(() => selectTank(profile, id))}
            >
              <TankPreview spec={buildSpec(td, o.config)} size={44} />
              <span class="carousel__name">
                {roman(td.tier)} {loc(td.name)}
              </span>
            </button>
          );
        })}
      </nav>
    </main>
  );
}
