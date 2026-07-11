import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Copy, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../store';
import { Button, Card, Input, Label, Modal, SectionTitle, Toggle, cx } from '../components/ui';

interface AdminSettings {
  registrationOpen: boolean;
  maxUsers: number;
  allowUserInviteDefault: boolean;
  defaultProviderId: string;
  tieringEnabled: boolean;
  interventionSensitivity: 'off' | 'gentle' | 'active';
  providers: { id: string; type: string; label: string; model: string; baseUrl?: string; tier: number; hasKey: boolean }[];
  crisisResources: { country: string; label: string; number?: string; url?: string }[];
}

export function AdminScreen() {
  const { set, showToast } = useApp();
  const queryClient = useQueryClient();
  const [providerModal, setProviderModal] = useState(false);

  const { data } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => api.get<{ settings: AdminSettings }>('/api/admin/settings'),
  });
  const { data: usersData } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.get<{ users: any[] }>('/api/admin/users'),
  });
  const { data: invitesData } = useQuery({
    queryKey: ['invites'],
    queryFn: () => api.get<{ invites: any[] }>('/api/invites'),
  });

  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) => api.put('/api/admin/settings', patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
    onError: (e) => showToast(e instanceof Error ? e.message : 'Failed', 'error'),
  });
  const createInvite = useMutation({
    mutationFn: () => api.post<{ code: string }>('/api/invites', {}),
    onSuccess: (r) => {
      const url = `${location.origin}/?invite=${r.code}`;
      navigator.clipboard.writeText(url).catch(() => {});
      showToast('Invite link copied to clipboard', 'calm');
      queryClient.invalidateQueries({ queryKey: ['invites'] });
    },
    onError: (e) => showToast(e instanceof Error ? e.message : 'Failed', 'error'),
  });
  const patchUser = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      api.patch(`/api/admin/users/${id}`, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
    onError: (e) => showToast(e instanceof Error ? e.message : 'Failed', 'error'),
  });
  const deleteUser = useMutation({
    mutationFn: (id: string) => api.del(`/api/admin/users/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
    onError: (e) => showToast(e instanceof Error ? e.message : 'Failed', 'error'),
  });
  const deleteProvider = useMutation({
    mutationFn: (id: string) => api.del(`/api/admin/providers/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
    onError: (e) => showToast(e instanceof Error ? e.message : 'Failed', 'error'),
  });

  const s = data?.settings;

  return (
    <div className="pt-8 pb-10 flex flex-col gap-5">
      <button onClick={() => set({ screen: 'main' })}
        className="flex items-center gap-2 self-start text-sm text-ink-300 hover:text-linen-100">
        <ArrowLeft size={16} /> Back
      </button>
      <SectionTitle sub="Server configuration. You can manage accounts and providers — but user data is encrypted; there is nothing here that reads it.">
        Admin
      </SectionTitle>

      {s && (
        <>
          <Card>
            <h3 className="mb-4 font-medium text-linen-100">AI providers</h3>
            <div className="flex flex-col gap-2">
              {s.providers.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-850 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-linen-100">
                      {p.label}
                      {s.defaultProviderId === p.id && (
                        <span className="ml-2 rounded-full bg-ember-500/15 px-2 py-0.5 text-[10px] text-ember-300">default</span>
                      )}
                    </p>
                    <p className="text-xs text-ink-400">
                      tier {p.tier} · {p.type}{p.baseUrl ? ` · ${p.baseUrl}` : ''}{p.hasKey ? ' · key set' : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {s.defaultProviderId !== p.id && (
                      <Button size="sm" variant="ghost" onClick={() => save.mutate({ defaultProviderId: p.id })}>
                        Make default
                      </Button>
                    )}
                    {p.id !== 'demo' && (
                      <Button size="sm" variant="ghost" onClick={() => deleteProvider.mutate(p.id)} aria-label="Remove provider">
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <Button size="sm" variant="soft" className="mt-3" onClick={() => setProviderModal(true)}>
              <Plus size={14} /> Add provider
            </Button>
            <p className="mt-3 text-xs leading-relaxed text-ink-400">
              Tip: for fully-private coaching, run Ollama and add it as “OpenAI-compatible” with
              base URL http://ollama:11434/v1 (see docker-compose.yml).
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-ink-800 pt-4">
              <div>
                <p className="text-sm text-linen-300">Tiered escalation</p>
                <p className="text-xs text-ink-400">Quietly switch to a stronger model when a conversation hits a roadblock</p>
              </div>
              <Toggle on={s.tieringEnabled} label="Tiered escalation" onChange={(v) => save.mutate({ tieringEnabled: v })} />
            </div>
          </Card>

          <Card>
            <h3 className="mb-3 font-medium text-linen-100">Coaching interventions</h3>
            <p className="mb-3 text-[13px] text-ink-300">
              How readily the coach steps in before a heated message is sent.
            </p>
            <div className="flex gap-2">
              {(['off', 'gentle', 'active'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => save.mutate({ interventionSensitivity: v })}
                  className={cx(
                    'flex-1 rounded-xl border px-3 py-2 text-sm capitalize transition-colors',
                    s.interventionSensitivity === v
                      ? 'border-ember-500/50 bg-ember-500/10 text-ember-300'
                      : 'border-ink-700 bg-ink-850 text-ink-300 hover:border-ink-600'
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <h3 className="mb-4 font-medium text-linen-100">Registration & invites</h3>
            <div className="flex items-center justify-between">
              <p className="text-sm text-linen-300">Open registration</p>
              <Toggle on={s.registrationOpen} label="Open registration" onChange={(v) => save.mutate({ registrationOpen: v })} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-sm text-linen-300">New users can invite others</p>
              <Toggle on={s.allowUserInviteDefault} label="Users can invite" onChange={(v) => save.mutate({ allowUserInviteDefault: v })} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-linen-300">Member limit</p>
                <p className="text-xs text-ink-400">0 = unlimited · counted at signup</p>
              </div>
              <Input
                type="number"
                min={0}
                aria-label="Member limit"
                className="w-24 text-right"
                defaultValue={s.maxUsers}
                onBlur={(e) => {
                  const v = Math.max(0, Number(e.target.value) || 0);
                  if (v !== s.maxUsers) save.mutate({ maxUsers: v });
                }}
              />
            </div>
            <Button size="sm" variant="soft" className="mt-4" onClick={() => createInvite.mutate()}>
              <Copy size={14} /> Create invite link
            </Button>
            <div className="mt-3 flex flex-col gap-1.5">
              {(invitesData?.invites ?? []).slice(0, 6).map((i) => (
                <p key={i.id} className="truncate text-xs text-ink-400">
                  {i.used ? '✓ used · ' : ''}{location.origin}/?invite={i.code}
                </p>
              ))}
            </div>
          </Card>

          <Card>
            <h3 className="mb-4 font-medium text-linen-100">People on this server</h3>
            <div className="flex flex-col gap-2">
              {(usersData?.users ?? []).map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-850 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-linen-100">{u.email}</p>
                    <p className="text-xs text-ink-400">
                      {u.role}{u.canInvite ? ' · can invite' : ''} · joined {new Date(u.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button size="sm" variant="ghost"
                      onClick={() => patchUser.mutate({ id: u.id, patch: { canInvite: !u.canInvite } })}>
                      {u.canInvite ? 'Revoke invite' : 'Allow invite'}
                    </Button>
                    {u.role !== 'admin' && (
                      <Button size="sm" variant="ghost" aria-label={`Delete ${u.email}`}
                        onClick={() => {
                          if (confirm(`Delete ${u.email} and all their (encrypted) data? This cannot be undone.`)) {
                            deleteUser.mutate(u.id);
                          }
                        }}>
                        <Trash2 size={14} className="text-rose-400" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <ProviderModal open={providerModal} onClose={() => setProviderModal(false)} />
    </div>
  );
}

const PROVIDER_PRESETS = [
  { type: 'anthropic', label: 'Claude (Anthropic)', model: 'claude-sonnet-5', needsUrl: false },
  { type: 'google', label: 'Gemini (Google)', model: 'gemini-2.5-flash', needsUrl: false },
  { type: 'openai', label: 'ChatGPT (OpenAI)', model: 'gpt-5', needsUrl: false },
  { type: 'openai-compatible', label: 'OpenAI-compatible (Ollama, gateways…)', model: 'llama3.1', needsUrl: true },
] as const;

function ProviderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { showToast } = useApp();
  const queryClient = useQueryClient();
  const [preset, setPreset] = useState(0);
  const [model, setModel] = useState<string>(PROVIDER_PRESETS[0].model);
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('http://ollama:11434/v1');
  const [tier, setTier] = useState(2);
  const [busy, setBusy] = useState(false);

  const p = PROVIDER_PRESETS[preset];

  async function add() {
    setBusy(true);
    try {
      await api.post('/api/admin/providers', {
        type: p.type,
        model,
        apiKey: apiKey || undefined,
        baseUrl: p.needsUrl ? baseUrl : undefined,
        tier,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      showToast('Provider added — set it as default when ready', 'calm');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add an AI provider">
      <div className="flex flex-col gap-3">
        <div>
          <Label>Provider</Label>
          <select
            value={preset}
            aria-label="Provider preset"
            onChange={(e) => {
              const i = Number(e.target.value);
              setPreset(i);
              setModel(PROVIDER_PRESETS[i].model);
            }}
            className="w-full rounded-xl bg-ink-850 border border-ink-700 px-3 py-2.5 text-sm text-linen-100"
          >
            {PROVIDER_PRESETS.map((pp, i) => <option key={pp.type} value={i}>{pp.label}</option>)}
          </select>
        </div>
        <div>
          <Label>Model</Label>
          <Input value={model} onChange={(e) => setModel(e.target.value)} />
        </div>
        {p.needsUrl && (
          <div>
            <Label hint="e.g. http://ollama:11434/v1">Base URL</Label>
            <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </div>
        )}
        <div>
          <Label hint={p.needsUrl ? 'often not needed for Ollama' : 'stored encrypted; never sent to browsers'}>API key</Label>
          <Input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
        </div>
        <div>
          <Label hint="1 = cheap/fast · higher = stronger (used by escalation)">Tier</Label>
          <Input type="number" min={1} max={5} value={tier} onChange={(e) => setTier(Number(e.target.value))} />
        </div>
        <Button className="mt-2" onClick={add} disabled={busy || !model}>Add provider</Button>
      </div>
    </Modal>
  );
}
