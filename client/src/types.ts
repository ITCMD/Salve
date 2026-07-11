export interface PublicUser {
  id: string;
  displayName: string;
  role: string;
  onboarded: boolean;
  canInvite: boolean;
  email: string;
}

export interface RatedItem {
  key: string;
  severity?: number;
  note?: string;
}

export interface Profile {
  biblicalWisdom?: boolean;
  bibleTranslation?: string;
  language?: string;
  personalInfo: {
    name: string;
    gender?: string;
    age?: number;
    isParent?: boolean;
    childAges?: string;
  };
  conditions: RatedItem[];
  commSkills: RatedItem[];
  triggers: RatedItem[];
  helpfuls: RatedItem[];
  calmStrategies: RatedItem[];
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  role: 'user' | 'ai' | 'system';
  body: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  type: 'self' | 'prechat' | 'cross_user' | 'copy_paste';
  topicId?: string | null;
  relationshipId?: string | null;
  participants: { id: string; name: string }[];
  lastMessage: { body: string; role: string; senderId: string; createdAt: string } | null;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface Topic {
  id: string;
  relationshipId?: string | null;
  title: string;
  status: 'open' | 'resolved' | 'recurring';
  hasFullMemory: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface Relationship {
  id: string;
  kind: string;
  counterpartUserId?: string | null;
  label: string;
  createdAt: string;
}

export interface ConversationCard {
  id?: string;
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
  createdAt?: string;
}

export interface CrisisResource {
  country: string;
  label: string;
  number?: string;
  url?: string;
}

export interface AiInfo {
  provider: { id: string; label: string; type: string; model: string; tier: number };
  external: boolean;
  consented: boolean;
  sensitivity: 'off' | 'gentle' | 'active';
}
