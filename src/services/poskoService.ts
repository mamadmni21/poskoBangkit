import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  buildRecoveryNeedsFromDamage,
  createDemoSeedBundle,
} from '../data/catalog';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase/config';
import type {
  AidCommitment,
  AuditLogEntry,
  CommitmentStatus,
  DisasterPhase,
  DisasterReport,
  DisasterType,
  HeadcountBreakdown,
  Language,
  NeedCategory,
  NeedItem,
  Organization,
  OrgType,
  PoskoLocation,
  RecoveryDamage,
  ReportMedia,
  ReportStatus,
  UrgencyLevel,
  UserProfile,
  UserRole,
  VulnerableGroup,
} from '../types/posko';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function ensureMinStr(val: string, fallback: string, minLen: number, maxLen: number): string {
  const cleaned = clampStr(val, maxLen);
  return cleaned.length >= minLen ? cleaned : clampStr(fallback, maxLen);
}

let seedInFlightPromise: Promise<void> | null = null;

export async function ensureUserProfile(
  firebaseUser: User,
  preferredLang: Language
): Promise<UserProfile> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'contact');
  const isDefaultAdmin = firebaseUser.email === 'mamad.ismanto@gmail.com';

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const initialRole: UserRole = isDefaultAdmin ? 'admin' : 'community_reporter';
    const profile: UserProfile = {
      uid: firebaseUser.uid,
      displayName: clampStr(firebaseUser.displayName || 'Relawan Posko', 120),
      role: initialRole,
      activeDemoRole: isDefaultAdmin ? 'government_coordinator' : 'community_reporter',
      preferredLang,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, profile);
    batch.set(privateRef, {
      uid: firebaseUser.uid,
      email: clampStr(firebaseUser.email || 'user@poskobangkit.id', 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (isDefaultAdmin) {
      batch.set(doc(db, 'admins', firebaseUser.uid), {
        uid: firebaseUser.uid,
        email: clampStr(firebaseUser.email || '', 200),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return {
      ...profile,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function updateActiveDemoRole(
  uid: string,
  activeDemoRole: UserRole,
  preferredLang?: Language
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    const payload: Record<string, unknown> = {
      activeDemoRole,
      updatedAt: serverTimestamp(),
    };
    if (preferredLang) {
      payload.preferredLang = preferredLang;
    }
    await updateDoc(userRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserCoordinationArea(
  uid: string,
  locationName: string
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      locationName: clampStr(locationName, 140),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserRoleAdmin(
  targetUid: string,
  newRole: UserRole,
  actorName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const userRef = doc(db, 'users', targetUid);
  const logId = makeSafeId('log_role');
  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      role: newRole,
      activeDemoRole: newRole,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'user',
      entityId: targetUid,
      action: 'role_updated',
      actorUid: uid,
      actorName: ensureMinStr(actorName, 'Admin', 1, 120),
      actorRole: 'admin',
      summaryId: clampStr(`Admin mengubah peran pengguna ${targetUid} menjadi ${newRole}.`, 300),
      summaryEn: clampStr(`Admin updated user ${targetUid} role to ${newRole}.`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export interface WorkspaceSnapshotCallbacks {
  onLocations: (rows: PoskoLocation[]) => void;
  onOrganizations: (rows: Organization[]) => void;
  onReports: (rows: DisasterReport[]) => void;
  onNeeds: (rows: NeedItem[]) => void;
  onCommitments: (rows: AidCommitment[]) => void;
  onAuditLogs: (rows: AuditLogEntry[]) => void;
  onError: (err: Error) => void;
}

export function subscribePoskoWorkspace(
  uid: string,
  role: UserRole,
  callbacks: WorkspaceSnapshotCallbacks
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  const canSeeUnverified = role === 'government_coordinator' || role === 'admin';

  // 1. Locations
  const locQ = canSeeUnverified
    ? query(collection(db, 'locations'), limit(50))
    : query(collection(db, 'locations'), where('isVerified', '==', true), limit(50));
  unsubs.push(
    onSnapshot(
      locQ,
      (snap) => {
        callbacks.onLocations(snap.docs.map((d) => d.data() as PoskoLocation));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'locations');
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  // 2. Organizations
  const orgQ = query(
    collection(db, 'organizations'),
    where('isActive', '==', true),
    limit(50)
  );
  unsubs.push(
    onSnapshot(
      orgQ,
      (snap) => {
        callbacks.onOrganizations(snap.docs.map((d) => d.data() as Organization));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'organizations');
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  // 3. Reports
  const repQ = canSeeUnverified
    ? query(collection(db, 'reports'), limit(80))
    : query(
        collection(db, 'reports'),
        where('status', 'in', ['verified', 'partially_fulfilled', 'fulfilled', 'closed']),
        limit(80)
      );
  unsubs.push(
    onSnapshot(
      repQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as DisasterReport);
        if (!canSeeUnverified) {
          // Also fetch reporter's own submitted reports
          getDocs(
            query(collection(db, 'reports'), where('reporterUid', '==', uid), limit(30))
          )
            .then((ownSnap) => {
              const map = new Map<string, DisasterReport>();
              list.forEach((r) => map.set(r.id, r));
              ownSnap.docs.forEach((d) => {
                const r = d.data() as DisasterReport;
                map.set(r.id, r);
              });
              callbacks.onReports(Array.from(map.values()));
            })
            .catch(() => callbacks.onReports(list));
        } else {
          callbacks.onReports(list);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'reports');
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  // 4. Needs
  const needQ = canSeeUnverified
    ? query(collection(db, 'needs'), limit(150))
    : query(collection(db, 'needs'), where('isVerifiedReport', '==', true), limit(150));
  unsubs.push(
    onSnapshot(
      needQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NeedItem);
        if (!canSeeUnverified) {
          getDocs(
            query(collection(db, 'needs'), where('createdByUid', '==', uid), limit(60))
          )
            .then((ownSnap) => {
              const map = new Map<string, NeedItem>();
              list.forEach((n) => map.set(n.id, n));
              ownSnap.docs.forEach((d) => {
                const n = d.data() as NeedItem;
                map.set(n.id, n);
              });
              callbacks.onNeeds(Array.from(map.values()));
            })
            .catch(() => callbacks.onNeeds(list));
        } else {
          callbacks.onNeeds(list);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'needs');
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  // 5. Commitments
  const comQ = query(
    collection(db, 'commitments'),
    where('visibility', '==', 'shared'),
    limit(150)
  );
  unsubs.push(
    onSnapshot(
      comQ,
      (snap) => {
        callbacks.onCommitments(snap.docs.map((d) => d.data() as AidCommitment));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'commitments');
        } catch (e) {
          callbacks.onError(e as Error);
        }
      }
    )
  );

  // 6. Audit Logs
  const logQ = query(
    collection(db, 'auditLogs'),
    where('visibility', '==', 'shared'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  let fallbackLogUnsub: Unsubscribe | null = null;
  unsubs.push(
    onSnapshot(
      logQ,
      (snap) => {
        callbacks.onAuditLogs(snap.docs.map((d) => d.data() as AuditLogEntry));
      },
      (err) => {
        // Fallback without composite index if index not yet created
        const fallbackQ = query(
          collection(db, 'auditLogs'),
          where('visibility', '==', 'shared'),
          limit(40)
        );
        fallbackLogUnsub?.();
        fallbackLogUnsub = onSnapshot(
          fallbackQ,
          (snap2) => {
            callbacks.onAuditLogs(snap2.docs.map((d) => d.data() as AuditLogEntry));
          },
          (err2) => {
            try {
              handleFirestoreError(err2 || err, OperationType.LIST, 'auditLogs');
            } catch (e) {
              callbacks.onError(e as Error);
            }
          }
        );
      }
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
    fallbackLogUnsub?.();
  };
}

export async function seedDemoScenario(ownerUid: string): Promise<void> {
  if (seedInFlightPromise) {
    return seedInFlightPromise;
  }

  const runSeed = async () => {
    const bundle = createDemoSeedBundle(ownerUid);
    try {
      // Batch 1: Parent locations & organizations
      const batch1 = writeBatch(db);
      bundle.locations.forEach((loc) => {
        batch1.set(doc(db, 'locations', loc.id), {
          ...loc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      bundle.organizations.forEach((org) => {
        batch1.set(doc(db, 'organizations', org.id), {
          ...org,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch1.commit();

      // Batch 2: Reports & calculated needs
      const batch2 = writeBatch(db);
      bundle.reports.forEach((rep) => {
        const payload: Record<string, unknown> = {
          ...rep,
          verifiedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        batch2.set(doc(db, 'reports', rep.id), payload);
      });
      bundle.needs.forEach((need) => {
        batch2.set(doc(db, 'needs', need.id), {
          ...need,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch2.commit();

      // Batch 3: Commitments & audit logs
      const batch3 = writeBatch(db);
      bundle.commitments.forEach((com) => {
        const payload: Record<string, unknown> = {
          ...com,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (com.status === 'confirmed') {
          payload.confirmedAt = serverTimestamp();
        }
        batch3.set(doc(db, 'commitments', com.id), payload);
      });
      bundle.auditLogs.forEach((log) => {
        batch3.set(doc(db, 'auditLogs', log.id), {
          ...log,
          createdAt: serverTimestamp(),
        });
      });
      await batch3.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'demoSeedBatch');
    }
  };

  seedInFlightPromise = runSeed().finally(() => {
    seedInFlightPromise = null;
  });
  return seedInFlightPromise;
}

export interface SubmitReportPayload {
  existingLocation?: PoskoLocation;
  newLocationName: string;
  regency: string;
  district: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  phase: DisasterPhase;
  disasterType?: DisasterType;
  photoDataUrl?: string;
  photoCaption?: string;
  reporterName: string;
  totalEvacuees: number;
  headcount: HeadcountBreakdown;
  recoveryDamage: RecoveryDamage;
  notes: string;
  autoVerify: boolean;
  needsInput: Array<{
    category: NeedCategory;
    itemKey: string;
    itemNameId: string;
    itemNameEn: string;
    unitId: string;
    unitEn: string;
    quantityRequested: number;
    urgency: UrgencyLevel;
    vulnerableGroup: VulnerableGroup;
  }>;
}

export async function fetchReportMedia(
  reportId: string
): Promise<ReportMedia | null> {
  try {
    const snap = await getDoc(doc(db, 'reports', reportId, 'media', 'proof'));
    return snap.exists() ? (snap.data() as ReportMedia) : null;
  } catch {
    return null;
  }
}

export async function submitPoskoReport(
  payload: SubmitReportPayload
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const reportId = makeSafeId('rep');
  const locationId = payload.existingLocation
    ? payload.existingLocation.id
    : makeSafeId('loc');
  const locationName = ensureMinStr(
    payload.existingLocation ? payload.existingLocation.name : payload.newLocationName,
    'Posko Warga',
    2,
    140
  );
  const safeRegency = ensureMinStr(
    payload.existingLocation ? payload.existingLocation.regency : payload.regency,
    'Indonesia',
    2,
    120
  );
  const safeDistrict = ensureMinStr(
    payload.existingLocation ? payload.existingLocation.district : payload.district,
    'Kecamatan',
    2,
    120
  );
  const safeLat = Math.max(-90, Math.min(90, Number(payload.lat) || -6.92));
  const safeLng = Math.max(-180, Math.min(180, Number(payload.lng) || 110.55));
  const safeReporterName = ensureMinStr(payload.reporterName, 'Warga Posko', 2, 120);
  const status: ReportStatus = payload.autoVerify ? 'verified' : 'submitted';
  const hasPhoto = Boolean(payload.photoDataUrl);

  try {
    const batch = writeBatch(db);

    if (!payload.existingLocation) {
      batch.set(doc(db, 'locations', locationId), {
        id: locationId,
        name: locationName,
        type: 'posko',
        regency: safeRegency,
        district: safeDistrict,
        lat: safeLat,
        lng: safeLng,
        mapX: Math.max(0, Math.min(1000, Math.round(payload.mapX))),
        mapY: Math.max(0, Math.min(1000, Math.round(payload.mapY))),
        isVerified: payload.autoVerify,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const reportDoc: Record<string, unknown> = {
      id: reportId,
      locationId,
      locationName,
      regency: safeRegency,
      district: safeDistrict,
      mapX: Math.max(0, Math.min(1000, Math.round(payload.mapX))),
      mapY: Math.max(0, Math.min(1000, Math.round(payload.mapY))),
      reporterUid: uid,
      reporterName: safeReporterName,
      status,
      phase: payload.phase,
      disasterType: payload.disasterType || 'flood',
      hasPhoto,
      photoCaption: clampStr(payload.photoCaption || '', 240),
      totalEvacuees: Math.max(0, Math.round(payload.totalEvacuees)),
      headcount: payload.headcount,
      recoveryDamage: {
        ...payload.recoveryDamage,
        notes: clampStr(payload.recoveryDamage.notes, 500),
      },
      notes: clampStr(payload.notes, 800),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.autoVerify) {
      reportDoc.verifiedByUid = uid;
      reportDoc.verifiedByName = 'Petugas BPBD Kab. Demak';
      reportDoc.verifiedAt = serverTimestamp();
    }
    batch.set(doc(db, 'reports', reportId), reportDoc);

    if (payload.photoDataUrl) {
      batch.set(doc(db, 'reports', reportId, 'media', 'proof'), {
        id: 'proof',
        reportId,
        uploaderUid: uid,
        photoDataUrl: payload.photoDataUrl,
        caption: clampStr(payload.photoCaption || '', 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    payload.needsInput.forEach((item, idx) => {
      if (item.quantityRequested <= 0) return;
      const needId = makeSafeId(`need_${idx}`);
      batch.set(doc(db, 'needs', needId), {
        id: needId,
        reportId,
        locationId,
        locationName,
        district: safeDistrict,
        isVerifiedReport: payload.autoVerify,
        isClosed: false,
        phase: payload.phase,
        category: item.category,
        itemKey: ensureMinStr(item.itemKey, 'custom_item', 1, 80),
        itemNameId: ensureMinStr(item.itemNameId, 'Kebutuhan Darurat', 1, 140),
        itemNameEn: ensureMinStr(item.itemNameEn, 'Emergency Supply', 1, 140),
        unitId: ensureMinStr(item.unitId, 'unit', 1, 40),
        unitEn: ensureMinStr(item.unitEn, 'units', 1, 40),
        quantityRequested: Math.min(1000000, Math.max(1, Math.round(item.quantityRequested))),
        quantityCommitted: 0,
        quantityDelivered: 0,
        urgency: item.urgency,
        vulnerableGroup: item.vulnerableGroup,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const logId = makeSafeId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'report',
      entityId: reportId,
      action: payload.autoVerify ? 'report_verified' : 'report_submitted',
      actorUid: uid,
      actorName: safeReporterName,
      actorRole: payload.autoVerify ? 'government_coordinator' : 'community_reporter',
      summaryId: clampStr(`Laporan baru masuk dari ${locationName} (${payload.totalEvacuees} pengungsi, ${payload.needsInput.length} jenis kebutuhan).`, 300),
      summaryEn: clampStr(`New report submitted from ${locationName} (${payload.totalEvacuees} evacuees, ${payload.needsInput.length} need items).`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${reportId}`);
  }
}

export async function verifyReportByGov(
  report: DisasterReport,
  relatedNeeds: NeedItem[],
  verifierName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', report.id), {
      status: 'verified',
      verifiedByUid: uid,
      verifiedByName: clampStr(verifierName, 120),
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'locations', report.locationId), {
      isVerified: true,
      updatedAt: serverTimestamp(),
    });
    relatedNeeds.forEach((n) => {
      batch.update(doc(db, 'needs', n.id), {
        isVerifiedReport: true,
        updatedAt: serverTimestamp(),
      });
    });
    const logId = makeSafeId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'report',
      entityId: report.id,
      action: 'report_verified',
      actorUid: uid,
      actorName: ensureMinStr(verifierName, 'Petugas BPBD', 1, 120),
      actorRole: 'government_coordinator',
      summaryId: clampStr(`BPBD memverifikasi ${report.locationName}; kebutuhan kini terbuka untuk diklaim.`, 300),
      summaryEn: clampStr(`BPBD verified ${report.locationName}; needs are now open for relief claims.`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${report.id}`);
  }
}

export async function commitToNeed(
  need: NeedItem,
  report: DisasterReport | undefined,
  org: Organization,
  quantityCommitted: number,
  expectedDate: string,
  actorName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const comId = makeSafeId('com');
  const qty = Math.min(1000000, Math.max(1, Math.round(quantityCommitted)));
  const nextCommitted = Math.min(1000000, need.quantityCommitted + qty);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'commitments', comId), {
      id: comId,
      needId: need.id,
      reportId: need.reportId,
      locationId: need.locationId,
      locationName: need.locationName,
      itemNameId: need.itemNameId,
      itemNameEn: need.itemNameEn,
      unitId: need.unitId,
      unitEn: need.unitEn,
      orgId: org.id,
      orgName: org.name,
      orgType: org.type,
      actorUid: uid,
      actorName: ensureMinStr(actorName, 'Tim Relawan', 2, 120),
      quantityCommitted: qty,
      expectedDate: ensureMinStr(expectedDate, '2026-12-15', 4, 40),
      status: 'committed',
      deliveryPhotoNote: '',
      visibility: 'shared',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'needs', need.id), {
      quantityCommitted: nextCommitted,
      updatedAt: serverTimestamp(),
    });
    if (report && report.status === 'verified') {
      batch.update(doc(db, 'reports', report.id), {
        status: 'partially_fulfilled',
        updatedAt: serverTimestamp(),
      });
    }
    const logId = makeSafeId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'commitment',
      entityId: comId,
      action: 'commitment_created',
      actorUid: uid,
      actorName: ensureMinStr(org.name, 'Relawan', 1, 120),
      actorRole: 'relief_actor',
      summaryId: clampStr(`${org.name} berkomitmen mengirim ${qty} ${need.unitId} ${need.itemNameId} ke ${need.locationName}.`, 300),
      summaryEn: clampStr(`${org.name} committed ${qty} ${need.unitEn} of ${need.itemNameEn} to ${need.locationName}.`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `commitments/${comId}`);
  }
}

export async function updateCommitmentDeliveryStatus(
  commitment: AidCommitment,
  nextStatus: Extract<CommitmentStatus, 'dispatched' | 'delivered'>,
  note: string,
  actorName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'commitments', commitment.id), {
      status: nextStatus,
      deliveryPhotoNote: clampStr(note || commitment.deliveryPhotoNote, 300),
      updatedAt: serverTimestamp(),
    });
    const logId = makeSafeId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'commitment',
      entityId: commitment.id,
      action: `commitment_${nextStatus}`,
      actorUid: uid,
      actorName: ensureMinStr(actorName, 'Tim Relawan', 1, 120),
      actorRole: 'relief_actor',
      summaryId: clampStr(`${commitment.orgName} memperbarui status ${commitment.itemNameId} (${commitment.locationName}) menjadi ${nextStatus}.`, 300),
      summaryEn: clampStr(`${commitment.orgName} updated ${commitment.itemNameEn} (${commitment.locationName}) status to ${nextStatus}.`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `commitments/${commitment.id}`);
  }
}

export async function confirmReceiptByReporter(
  commitment: AidCommitment,
  need: NeedItem | undefined,
  report: DisasterReport | undefined,
  allReportNeeds: NeedItem[],
  photoNote: string,
  confirmerName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'commitments', commitment.id), {
      status: 'confirmed',
      deliveryPhotoNote: clampStr(photoNote || commitment.deliveryPhotoNote || 'Diterima baik di posko.', 300),
      confirmedByUid: uid,
      confirmedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (need) {
      const updatedDelivered = Math.min(
        need.quantityRequested,
        need.quantityDelivered + commitment.quantityCommitted
      );
      batch.update(doc(db, 'needs', need.id), {
        quantityDelivered: updatedDelivered,
        updatedAt: serverTimestamp(),
      });

      if (report && report.status !== 'closed') {
        const allMet = allReportNeeds.every((n) => {
          const deliv = n.id === need.id ? updatedDelivered : n.quantityDelivered;
          return deliv >= n.quantityRequested;
        });
        batch.update(doc(db, 'reports', report.id), {
          status: allMet ? 'fulfilled' : 'partially_fulfilled',
          updatedAt: serverTimestamp(),
        });
      }
    }

    const logId = makeSafeId('log');
    const safeConfirmer = ensureMinStr(confirmerName, 'Koordinator Posko', 1, 120);
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'commitment',
      entityId: commitment.id,
      action: 'receipt_confirmed',
      actorUid: uid,
      actorName: safeConfirmer,
      actorRole: 'community_reporter',
      summaryId: clampStr(`${safeConfirmer} mengonfirmasi terima ${commitment.quantityCommitted} ${commitment.unitId} ${commitment.itemNameId} di ${commitment.locationName}.`, 300),
      summaryEn: clampStr(`${safeConfirmer} confirmed receipt of ${commitment.quantityCommitted} ${commitment.unitEn} of ${commitment.itemNameEn} at ${commitment.locationName}.`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `commitments/${commitment.id}`);
  }
}

export async function switchReportToRecovery(
  report: DisasterReport,
  damage: RecoveryDamage,
  actorName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const isVerified = report.status !== 'submitted';
  const newNeeds = buildRecoveryNeedsFromDamage(
    report.id,
    report.locationId,
    report.locationName,
    report.district,
    damage,
    uid,
    isVerified
  );

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', report.id), {
      phase: 'recovery',
      recoveryDamage: {
        ...damage,
        notes: clampStr(damage.notes, 500),
      },
      updatedAt: serverTimestamp(),
    });

    newNeeds.forEach((n) => {
      batch.set(doc(db, 'needs', n.id), {
        ...n,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const logId = makeSafeId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'report',
      entityId: report.id,
      action: 'phase_recovery',
      actorUid: uid,
      actorName: ensureMinStr(actorName, 'Koordinator Posko', 1, 120),
      actorRole: 'community_reporter',
      summaryId: clampStr(`${report.locationName} dialihkan ke Fase Pemulihan (${damage.housesDamaged} rumah, ${damage.livelihoodsLost} KK mata pencaharian).`, 300),
      summaryEn: clampStr(`${report.locationName} switched to Recovery Phase (${damage.housesDamaged} houses, ${damage.livelihoodsLost} livelihoods affected).`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${report.id}`);
  }
}

export async function pingActorsForGap(
  need: NeedItem,
  coordinatorName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const logId = makeSafeId('log');
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'need',
      entityId: need.id,
      action: 'gap_alert_ping',
      actorUid: uid,
      actorName: ensureMinStr(coordinatorName, 'Petugas BPBD', 1, 120),
      actorRole: 'government_coordinator',
      summaryId: clampStr(`BPBD mengirim peringatan kesenjangan 0% untuk ${need.itemNameId} di ${need.locationName}.`, 300),
      summaryEn: clampStr(`BPBD sent priority gap alert for ${need.itemNameEn} at ${need.locationName}.`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${logId}`);
  }
}

export async function createOrganizationRecord(
  name: string,
  type: OrgType,
  contact: string,
  areaOfOperation: string,
  autoVerify: boolean,
  actorName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const orgId = makeSafeId('org');
  const safeName = ensureMinStr(name, 'Organisasi Relawan', 2, 160);
  const safeContact = ensureMinStr(contact, '0812-0000-0000', 3, 140);
  const safeArea = ensureMinStr(areaOfOperation, 'Kabupaten Demak', 2, 160);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', orgId), {
      id: orgId,
      name: safeName,
      type,
      contact: safeContact,
      areaOfOperation: safeArea,
      isVerified: autoVerify,
      isActive: true,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const logId = makeSafeId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      entityType: 'organization',
      entityId: orgId,
      action: 'org_registered',
      actorUid: uid,
      actorName: ensureMinStr(actorName, 'Admin', 1, 120),
      actorRole: 'admin',
      summaryId: clampStr(`Organisasi ${safeName} didaftarkan ke jaringan Posko Bangkit.`, 300),
      summaryEn: clampStr(`Organization ${safeName} registered in Posko Bangkit network.`, 300),
      visibility: 'shared',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `organizations/${orgId}`);
  }
}

export async function listUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(50)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}
