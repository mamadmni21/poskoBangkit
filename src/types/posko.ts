export type Language = 'id' | 'en';

export type UserRole =
  | 'community_reporter'
  | 'relief_actor'
  | 'government_coordinator'
  | 'admin';

export type LocationType = 'posko' | 'village';
export type ReportStatus =
  | 'submitted'
  | 'verified'
  | 'partially_fulfilled'
  | 'fulfilled'
  | 'closed';
export type DisasterPhase = 'emergency' | 'recovery';
export type DisasterType =
  | 'flood'
  | 'tidal_flood'
  | 'storm'
  | 'landslide'
  | 'fire'
  | 'other';

export type NeedCategory =
  | 'food'
  | 'water'
  | 'baby'
  | 'hygiene'
  | 'medicine'
  | 'shelter'
  | 'recovery_material'
  | 'recovery_repair'
  | 'livelihood'
  | 'other';

export type UrgencyLevel = 'critical' | 'high' | 'medium';
export type VulnerableGroup =
  | 'general'
  | 'infant'
  | 'pregnant_nursing'
  | 'elderly'
  | 'disabled';

export type OrgType = 'government' | 'ngo' | 'company' | 'community';
export type CommitmentStatus =
  | 'committed'
  | 'dispatched'
  | 'delivered'
  | 'confirmed';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  activeDemoRole?: UserRole;
  orgId?: string;
  orgName?: string;
  locationId?: string;
  locationName?: string;
  preferredLang: Language;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PoskoLocation {
  id: string;
  name: string;
  type: LocationType;
  regency: string;
  district: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  isVerified: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Organization {
  id: string;
  name: string;
  type: OrgType;
  contact: string;
  areaOfOperation: string;
  isVerified: boolean;
  isActive: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HeadcountBreakdown {
  children: number;
  infants: number;
  women: number;
  pregnant: number;
  nursing: number;
  elderly: number;
  disabled: number;
}

export interface RecoveryDamage {
  housesDamaged: number;
  schoolsDamaged: number;
  clinicsDamaged: number;
  bridgesDamaged: number;
  marketsDamaged: number;
  livelihoodsLost: number;
  notes: string;
}

export interface DisasterReport {
  id: string;
  locationId: string;
  locationName: string;
  regency: string;
  district: string;
  mapX: number;
  mapY: number;
  reporterUid: string;
  reporterName: string;
  status: ReportStatus;
  phase: DisasterPhase;
  disasterType?: DisasterType;
  hasPhoto?: boolean;
  photoCaption?: string;
  totalEvacuees: number;
  headcount: HeadcountBreakdown;
  recoveryDamage: RecoveryDamage;
  verifiedByUid?: string;
  verifiedByName?: string;
  verifiedAt?: unknown;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportMedia {
  id: string;
  reportId: string;
  uploaderUid: string;
  photoDataUrl: string;
  caption: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NeedItem {
  id: string;
  reportId: string;
  locationId: string;
  locationName: string;
  district: string;
  isVerifiedReport: boolean;
  isClosed: boolean;
  phase: DisasterPhase;
  category: NeedCategory;
  itemKey: string;
  itemNameId: string;
  itemNameEn: string;
  unitId: string;
  unitEn: string;
  quantityRequested: number;
  quantityCommitted: number;
  quantityDelivered: number;
  urgency: UrgencyLevel;
  vulnerableGroup: VulnerableGroup;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AidCommitment {
  id: string;
  needId: string;
  reportId: string;
  locationId: string;
  locationName: string;
  itemNameId: string;
  itemNameEn: string;
  unitId: string;
  unitEn: string;
  orgId: string;
  orgName: string;
  orgType: OrgType;
  actorUid: string;
  actorName: string;
  quantityCommitted: number;
  expectedDate: string;
  status: CommitmentStatus;
  deliveryPhotoNote: string;
  confirmedByUid?: string;
  confirmedAt?: unknown;
  visibility: 'shared';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  entityType: 'report' | 'need' | 'commitment' | 'location' | 'organization' | 'user';
  entityId: string;
  action: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  summaryId: string;
  summaryEn: string;
  visibility: 'shared';
  createdAt?: unknown;
}

export type AppScreen =
  | 'dashboard'
  | 'report'
  | 'my_reports'
  | 'open_needs'
  | 'who_does_what'
  | 'admin';
