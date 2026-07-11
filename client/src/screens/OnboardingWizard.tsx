import { useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../store';
import { useT } from '../i18n';
import type { Profile, RatedItem } from '../types';
import { Ember } from '../components/Ember';
import { Button, Chip, Input, Label, cx } from '../components/ui';

/** Onboarding wizard (§7) — warm, non-clinical, each step skippable. */

const CONDITIONS = [
  ['adhd', 'ADHD'],
  ['bipolar', 'Bipolar'],
  ['autism', 'Autism spectrum'],
  ['narcissistic_patterns', 'Strong narcissistic patterns'],
  ['low_empathy_patterns', 'Low-empathy patterns'],
  ['anxiety', 'Anxiety'],
  ['depression', 'Depression'],
  ['ptsd', 'PTSD'],
] as const;

const SKILLS = [
  ['specific_feelings', 'Identifying my specific feelings (beyond sad/angry)'],
  ['feeling_causes', 'Identifying what’s causing my feelings'],
  ['sharing_thoughts', 'Sharing my thoughts effectively'],
  ['staying_unbiased', 'Staying unbiased'],
  ['keeping_temper', 'Keeping my temper'],
  ['humility', 'Humility / admitting fault'],
  ['others_side', 'Seeing the other person’s side'],
  ['relating', 'Relating to different kinds of people'],
  ['recognizing_emotions', 'Recognizing others’ emotions'],
  ['empathy', 'Being empathetic'],
] as const;

const TRIGGERS = [
  ['name_calling', 'Name-calling'],
  ['raised_voice', 'A raised voice'],
  ['passive_aggressive', 'Passive-aggressiveness'],
  ['stonewalling', 'Silence / stonewalling'],
  ['walking_away', 'Walking away mid-conversation'],
  ['inconsistent_emotions', 'Inconsistent emotions'],
  ['sarcasm', 'Sarcasm'],
  ['interrupting', 'Being interrupted'],
  ['ultimatums', 'Ultimatums'],
  ['bringing_up_past', 'Bringing up the past'],
] as const;

const HELPFULS = [
  ['affirmations', 'Affirmations'],
  ['acknowledgement', 'Acknowledgement'],
  ['validation', 'Validation'],
  ['visible_listening', 'Visible signs of listening'],
  ['calm_tone', 'A calm tone'],
  ['taking_breaks', 'Taking breaks'],
  ['i_statements', '“I” statements from the other person'],
] as const;

const CALM = [
  ['walk', 'Go for a walk'],
  ['music', 'Listen to music'],
  ['watch', 'Watch something'],
  ['game', 'Play a game'],
  ['company', 'Be with someone'],
  ['breathe', 'Breathe / meditate'],
  ['journal', 'Journal'],
  ['exercise', 'Physical exercise'],
] as const;

const STEPS = ['About you', 'Patterns', 'Skills', 'Triggers', 'What helps', 'Calming down', 'Faith'];

export const BIBLE_TRANSLATIONS = ['ESV', 'NIV', 'KJV', 'NKJV', 'NASB', 'CSB', 'RVR1960', 'NVI', 'NTV'];

export function OnboardingWizard() {
  const { user, set, showToast, lang } = useApp();
  const t = useT();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const [info, setInfo] = useState({ name: user?.displayName ?? '', gender: '', age: '', isParent: false, childAges: '' });
  const [conditions, setConditions] = useState<RatedItem[]>([]);
  const [conditionOther, setConditionOther] = useState('');
  const [skills, setSkills] = useState<Record<string, number>>(
    Object.fromEntries(SKILLS.map(([k]) => [k, 5]))
  );
  const [triggers, setTriggers] = useState<string[]>([]);
  const [helpfuls, setHelpfuls] = useState<string[]>([]);
  const [calm, setCalm] = useState<string[]>([]);
  const [biblicalWisdom, setBiblicalWisdom] = useState(false);
  const [bibleTranslation, setBibleTranslation] = useState('');
  const [customTrigger, setCustomTrigger] = useState('');
  const [customHelpful, setCustomHelpful] = useState('');
  const [customCalm, setCustomCalm] = useState('');

  async function finish() {
    setBusy(true);
    const profile: Profile = {
      biblicalWisdom,
      bibleTranslation: biblicalWisdom && bibleTranslation ? bibleTranslation : undefined,
      language: lang,
      personalInfo: {
        name: info.name.trim() || user?.displayName || 'Friend',
        gender: info.gender || undefined,
        age: info.age ? Number(info.age) : undefined,
        isParent: info.isParent,
        childAges: info.isParent ? info.childAges : undefined,
      },
      conditions: [
        ...conditions,
        ...(conditionOther.trim() ? [{ key: `custom:${conditionOther.trim()}` }] : []),
      ],
      commSkills: Object.entries(skills).map(([key, severity]) => ({ key, severity })),
      triggers: triggers.map((key) => ({ key })),
      helpfuls: helpfuls.map((key) => ({ key })),
      calmStrategies: calm.map((key) => ({ key })),
    };
    try {
      await api.put('/api/profile', { profile });
      set({ user: user ? { ...user, onboarded: true } : user, screen: 'main', tab: 'me' });
      showToast(t('Welcome to your space'), 'calm');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Could not save — try again'), 'error');
    } finally {
      setBusy(false);
    }
  }

  const toggle = (list: string[], setList: (v: string[]) => void, key: string) =>
    setList(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  return (
    <div className="flex min-h-screen flex-col py-8">
      <header className="mb-6 flex items-center gap-3">
        <Ember size={28} />
        <div className="flex-1">
          <p className="text-xs uppercase tracking-widest text-ink-400">{t('Getting to know you')}</p>
          <h1 className="font-display text-lg text-linen-50">{t(STEPS[step])}</h1>
        </div>
        <span className="text-sm text-ink-400">{step + 1} / {STEPS.length}</span>
      </header>

      {/* progress */}
      <div className="mb-8 flex gap-1.5">
        {STEPS.map((_, i) => (
          <div key={i} className={cx('h-1 flex-1 rounded-full transition-colors',
            i <= step ? 'bg-ember-500' : 'bg-ink-800')} />
        ))}
      </div>

      <div className="flex-1 animate-rise" key={step}>
        {step === 0 && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-ink-300">
              {t('Everything you share stays in your encrypted space. It helps the coach meet you where you are — you can change any of it later, in SysMem.')}
            </p>
            <div>
              <Label>{t('Name')}</Label>
              <Input value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label hint={t('optional')}>{t('Gender')}</Label>
                <Input value={info.gender} onChange={(e) => setInfo({ ...info, gender: e.target.value })} />
              </div>
              <div>
                <Label hint={t('optional')}>{t('Age')}</Label>
                <Input type="number" min={13} max={120} value={info.age}
                  onChange={(e) => setInfo({ ...info, age: e.target.value })} />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <Chip selected={info.isParent} onClick={() => setInfo({ ...info, isParent: !info.isParent })}>
                {t("I'm a parent")}
              </Chip>
              {info.isParent && (
                <Input placeholder={t('Child age(s), e.g. 4 and 7')} className="flex-1"
                  value={info.childAges} onChange={(e) => setInfo({ ...info, childAges: e.target.value })} />
              )}
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <p className="mb-4 text-sm leading-relaxed text-ink-300">
              <strong className="text-linen-100">{t('Things that can make communication harder for me.')}</strong>{' '}
              {t('These are patterns, not labels — the coach uses them only to support you, never to judge. Pick any that fit, then say how much each one affects your conversations.')}
            </p>
            <div className="flex flex-col gap-3">
              {CONDITIONS.map(([key, label]) => {
                const item = conditions.find((c) => c.key === key);
                return (
                  <div key={key} className="rounded-xl border border-ink-800 bg-ink-900 p-3">
                    <Chip selected={!!item} onClick={() =>
                      setConditions(item
                        ? conditions.filter((c) => c.key !== key)
                        : [...conditions, { key, severity: 5 }])
                    }>
                      {t(label)}
                    </Chip>
                    {item && (
                      <div className="mt-3 px-1">
                        <div className="flex justify-between text-xs text-ink-400">
                          <span>{t('Barely affects it')}</span><span>{t('Affects it a lot')}</span>
                        </div>
                        <input type="range" min={1} max={10} value={item.severity ?? 5}
                          aria-label={t(label)}
                          onChange={(e) =>
                            setConditions(conditions.map((c) =>
                              c.key === key ? { ...c, severity: Number(e.target.value) } : c))
                          } />
                      </div>
                    )}
                  </div>
                );
              })}
              <div>
                <Label hint={t('optional')}>{t('Prefer not to say / not listed')}</Label>
                <Input value={conditionOther} onChange={(e) => setConditionOther(e.target.value)}
                  placeholder={t('In your own words')} />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <p className="mb-5 text-sm leading-relaxed text-ink-300">
              {t("How easy or hard are these for you, honestly? There are no wrong answers — the coach leans in where it's hard.")}
            </p>
            <div className="flex flex-col gap-5">
              {SKILLS.map(([key, label]) => (
                <div key={key}>
                  <div className="mb-1 flex items-baseline justify-between gap-4">
                    <span className="text-sm text-linen-300">{t(label)}</span>
                    <span className={cx('text-xs tabular-nums',
                      skills[key] <= 3 ? 'text-rose-300' : skills[key] >= 8 ? 'text-sage-400' : 'text-ink-400')}>
                      {skills[key] <= 3 ? t('hard') : skills[key] >= 8 ? t('easy') : '·'}
                    </span>
                  </div>
                  <input type="range" min={1} max={10} value={skills[key]} aria-label={t(label)}
                    onChange={(e) => setSkills({ ...skills, [key]: Number(e.target.value) })} />
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <PickStep
            intro={t('What tends to upset you in hard conversations? The coach helps you notice these — and never weaponizes them.')}
            options={TRIGGERS} selected={triggers} onToggle={(k) => toggle(triggers, setTriggers, k)}
            custom={customTrigger} setCustom={setCustomTrigger}
            onAddCustom={() => {
              if (customTrigger.trim()) {
                setTriggers([...triggers, `custom:${customTrigger.trim()}`]);
                setCustomTrigger('');
              }
            }}
          />
        )}

        {step === 4 && (
          <PickStep
            intro={t('And what helps you feel heard when things are tense?')}
            options={HELPFULS} selected={helpfuls} onToggle={(k) => toggle(helpfuls, setHelpfuls, k)}
            custom={customHelpful} setCustom={setCustomHelpful}
            onAddCustom={() => {
              if (customHelpful.trim()) {
                setHelpfuls([...helpfuls, `custom:${customHelpful.trim()}`]);
                setCustomHelpful('');
              }
            }}
          />
        )}

        {step === 5 && (
          <PickStep
            intro={t('When you need to cool down, what actually works for you? The coach will suggest your own strategies when things heat up.')}
            options={CALM} selected={calm} onToggle={(k) => toggle(calm, setCalm, k)}
            custom={customCalm} setCustom={setCustomCalm}
            onAddCustom={() => {
              if (customCalm.trim()) {
                setCalm([...calm, `custom:${customCalm.trim()}`]);
                setCustomCalm('');
              }
            }}
          />
        )}

        {step === 6 && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-ink-300">
              {t("For those who follow Christ, Salve can root its coaching in Biblical wisdom — Scripture's teaching on gentleness, listening, forgiveness, and reconciliation (Proverbs 15:1, James 1:19, Ephesians 4, 1 Corinthians 13). This shapes how the coach counsels YOU; it's never pushed on the people you talk with.")}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setBiblicalWisdom(true)}
                aria-pressed={biblicalWisdom}
                className={cx(
                  'rounded-2xl border p-4 text-left transition-all',
                  biblicalWisdom
                    ? 'border-ember-500/50 bg-ember-500/10'
                    : 'border-ink-700 bg-ink-900 hover:border-ink-600'
                )}
              >
                <p className={cx('font-medium', biblicalWisdom ? 'text-ember-300' : 'text-linen-100')}>
                  {t('Yes — enable Biblical Wisdom')}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-300">
                  {t('Counsel grounded in Scripture, with verses woven in where they truly fit.')}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setBiblicalWisdom(false)}
                aria-pressed={!biblicalWisdom}
                className={cx(
                  'rounded-2xl border p-4 text-left transition-all',
                  !biblicalWisdom
                    ? 'border-ember-500/50 bg-ember-500/10'
                    : 'border-ink-700 bg-ink-900 hover:border-ink-600'
                )}
              >
                <p className={cx('font-medium', !biblicalWisdom ? 'text-ember-300' : 'text-linen-100')}>
                  {t('No thanks')}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-300">
                  {t('Keep coaching neutral. You can change this any time in SysMem.')}
                </p>
              </button>
            </div>
            {biblicalWisdom && (
              <div className="animate-rise">
                <Label hint={t('optional')}>{t('Preferred Bible translation')}</Label>
                <select
                  value={bibleTranslation}
                  onChange={(e) => setBibleTranslation(e.target.value)}
                  aria-label={t('Preferred Bible translation')}
                  className="w-full rounded-xl bg-ink-850 border border-ink-700 px-3 py-2.5 text-sm text-linen-100"
                >
                  <option value="">{t('No preference')}</option>
                  {BIBLE_TRANSLATIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="mt-8 flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
          <ArrowLeft size={16} /> {t('Back')}
        </Button>
        <div className="flex gap-2">
          {step > 0 && step < STEPS.length - 1 && (
            <Button variant="ghost" onClick={() => setStep(step + 1)}>{t('Skip for now')}</Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep(step + 1)}>
              {t('Next')} <ArrowRight size={16} />
            </Button>
          ) : (
            <Button onClick={finish} disabled={busy}>
              {busy ? t('Setting up…') : t('Enter my space')}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}

function PickStep({
  intro, options, selected, onToggle, custom, setCustom, onAddCustom,
}: {
  intro: string;
  options: readonly (readonly [string, string])[];
  selected: string[];
  onToggle: (key: string) => void;
  custom: string;
  setCustom: (v: string) => void;
  onAddCustom: () => void;
}) {
  const t = useT();
  return (
    <div>
      <p className="mb-5 text-sm leading-relaxed text-ink-300">{intro}</p>
      <div className="flex flex-wrap gap-2">
        {options.map(([key, label]) => (
          <Chip key={key} selected={selected.includes(key)} onClick={() => onToggle(key)}>
            {t(label)}
          </Chip>
        ))}
        {selected.filter((k) => k.startsWith('custom:')).map((k) => (
          <Chip key={k} selected onClick={() => onToggle(k)}>{k.slice(7)}</Chip>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Input placeholder={t('Add your own…')} value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onAddCustom(); } }} />
        <Button variant="soft" onClick={onAddCustom} aria-label={t('Add custom item')}>
          <Plus size={16} />
        </Button>
      </div>
    </div>
  );
}
