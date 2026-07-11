export interface PersonalInfo {
  name: string;
  gender?: string;
  age?: number;
  isParent?: boolean;
  childAges?: string;
}

export interface RatedItem {
  key: string;
  severity?: number; // 1-10
  note?: string;
}

export interface Profile {
  personalInfo: PersonalInfo;
  /** Per-user opt-in: coaching rooted in biblical wisdom (asked at onboarding). */
  biblicalWisdom?: boolean;
  /** Preferred Bible translation for quoted verses (e.g. ESV, NIV, RVR1960). */
  bibleTranslation?: string;
  /** Preferred UI/coaching language, e.g. 'es' (client-chosen; AI replies in it). */
  language?: string;
  conditions: RatedItem[];      // communication-affecting patterns (§7.2)
  commSkills: RatedItem[];      // strengths & weaknesses (§7.3)
  triggers: RatedItem[];        // §7.4
  helpfuls: RatedItem[];        // §7.5
  calmStrategies: RatedItem[];  // §7.6
}

export interface ConversationCard {
  title: string;
  relationshipId?: string;
  topicId?: string;
  feelings: string[];
  causes: string;
  needs: string;
  keyPoints: string[];
  theirSide: string;
  calmingPlan: string[];
  opener: string;
}

export interface AiProvider {
  id: string;
  type: 'openai' | 'anthropic' | 'google' | 'openai-compatible' | 'demo';
  label: string;
  baseUrl?: string;
  model: string;
  apiKeyEnc?: string; // encrypted with master key; never sent to clients
  tier: number; // 1 = cheap/fast, higher = stronger
}

export interface CrisisResource {
  country: string; // ISO code or 'default'
  label: string;
  number?: string;
  url?: string;
}

export interface ServerSettings {
  serverSalt: string;
  registrationOpen: boolean;
  /** Maximum member accounts on this server; 0 = unlimited. */
  maxUsers: number;
  allowUserInviteDefault: boolean;
  defaultProviderId: string;
  tieringEnabled: boolean;
  interventionSensitivity: 'off' | 'gentle' | 'active';
  providers: AiProvider[];
  crisisResources: CrisisResource[];
}

export type ChatMode = 'self' | 'prechat' | 'cross_user' | 'copy_paste';

export interface MessageMeta {
  provider?: string;
  model?: string;
  tier?: number;
  escalated?: boolean;
  improved?: boolean;
  [k: string]: unknown;
}

export interface PublicUser {
  id: string;
  displayName: string;
  role: string;
  onboarded: boolean;
  canInvite: boolean;
  email: string;
}
