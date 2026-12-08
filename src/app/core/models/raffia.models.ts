export type UserRole =
  | 'CHARGE_ETUDES'
  | 'CONCEPTION'
  | 'DECOUPE'
  | 'MOULE'
  | 'ADMIN_BE';

export type PermissionKey =
  | 'DASHBOARD_VIEW'
  | 'DASHBOARD_REFRESH'
  | 'DASHBOARD_KPI_DRILLDOWN'
  | 'DEMANDES_VIEW'
  | 'DEMANDES_MERCH_LOOKUP'
  | 'DEMANDES_CREATE'
  | 'DEMANDES_EDIT'
  | 'DEMANDES_DELETE'
  | 'CONCEPTION_VIEW'
  | 'CONCEPTION_ASSIGN'
  | 'CONCEPTION_UPLOAD'
  | 'CONCEPTION_WITHDRAW'
  | 'DECOUPE_VIEW'
  | 'DECOUPE_DOWNLOAD'
  | 'DECOUPE_UPDATE'
  | 'DECOUPE_EDIT'
  | 'MOULES_VIEW'
  | 'MOULES_UPDATE_3D_CNC'
  | 'MOULES_EDIT'
  | 'MOULES_CONTROL'
  | 'MOULES_VALIDATE_BE'
  | 'BONTEX_VIEW'
  | 'BONTEX_CREATE'
  | 'BONTEX_EDIT'
  | 'BONTEX_DELETE'
  | 'BONTEX_MANAGE'
  | 'ADMIN_VIEW'
  | 'ADMIN_USERS_MANAGE'
  | 'ADMIN_DEMANDES_EDIT'
  | 'ADMIN_DEMANDES_DELETE'
  | 'ADMIN_UNLOCK_J5'
  | 'ADMIN_MATRIX_MANAGE';

export type SystemPermission = PermissionKey;

export interface PermissionItem {
  key: PermissionKey;
  label: string;
  description: string;
  category: string;
}

export interface PermissionModuleGroup {
  id: string;
  title: string;
  icon: string;
  permissions: PermissionItem[];
}

export const PERMISSION_MODULES: PermissionModuleGroup[] = [
  {
    id: 'DASHBOARD',
    title: 'Tableau de bord & KPI',
    icon: 'dashboard',
    permissions: [
      { key: 'DASHBOARD_VIEW', label: 'Voir le Tableau de bord', description: 'Accès aux cartes KPI et graphiques atelier.', category: 'Pilotage' },
      { key: 'DASHBOARD_REFRESH', label: 'Synchroniser manuellement', description: 'Utiliser le bouton Actualiser.', category: 'Pilotage' },
      { key: 'DASHBOARD_KPI_DRILLDOWN', label: 'Cliquer sur les cartes KPI', description: 'Ouvrir les listes détaillées au clic.', category: 'Pilotage' },
    ],
  },
  {
    id: 'DEMANDES',
    title: 'Demandes Gabarits',
    icon: 'assignment',
    permissions: [
      { key: 'DEMANDES_VIEW', label: 'Consulter les demandes', description: 'Accès à l\'onglet Demandes Gabarits.', category: 'Demandes' },
      { key: 'DEMANDES_MERCH_LOOKUP', label: 'Recherche Merchandising', description: 'Interroger le tableau Merchandising par Code Sylob.', category: 'Demandes' },
      { key: 'DEMANDES_CREATE', label: 'Créer une demande', description: 'Soumettre une nouvelle demande de gabarit.', category: 'Demandes' },
      { key: 'DEMANDES_EDIT', label: 'Modifier une demande', description: 'Éditer les demandes existantes.', category: 'Demandes' },
      { key: 'DEMANDES_DELETE', label: 'Supprimer une demande', description: 'Supprimer définitivement un dossier.', category: 'Demandes' },
    ],
  },
  {
    id: 'CONCEPTION',
    title: 'Conception 2D',
    icon: 'architecture',
    permissions: [
      { key: 'CONCEPTION_VIEW', label: 'Consulter Conception 2D', description: 'Accès à l\'onglet Conception 2D.', category: 'Conception 2D' },
      { key: 'CONCEPTION_ASSIGN', label: 'Prendre en charge & Complexité', description: 'Assigner le concepteur et définir 1h / 8h / 14h.', category: 'Conception 2D' },
      { key: 'CONCEPTION_UPLOAD', label: 'Déposer fichier 2D (Drive)', description: 'Envoyer un fichier 2D et démarrer le sas 5 min.', category: 'Conception 2D' },
      { key: 'CONCEPTION_WITHDRAW', label: 'Retirer / Rejeter (5 min)', description: 'Annuler un fichier pendant la fenêtre de 5 min.', category: 'Conception 2D' },
    ],
  },
  {
    id: 'DECOUPE',
    title: 'Découpe Atelier',
    icon: 'content_cut',
    permissions: [
      { key: 'DECOUPE_VIEW', label: 'Consulter Découpe', description: 'Accès à l\'onglet Découpe.', category: 'Découpe' },
      { key: 'DECOUPE_DOWNLOAD', label: 'Télécharger fichiers 2D validés', description: 'Télécharger depuis Google Drive après les 5 min.', category: 'Découpe' },
      { key: 'DECOUPE_UPDATE', label: 'Mettre à jour les étapes', description: 'Gabarit en charge et cases Carton, Repassage, Priplaque…', category: 'Découpe' },
      { key: 'DECOUPE_EDIT', label: 'Édition globale Découpe', description: 'Droits de modification atelier découpe.', category: 'Découpe' },
    ],
  },
  {
    id: 'MOULES',
    title: 'Conception 3D & Moules',
    icon: 'view_in_ar',
    permissions: [
      { key: 'MOULES_VIEW', label: 'Consulter Suivi Moules', description: 'Accès à l\'onglet Conception 3D & Moules.', category: 'Moules & 3D' },
      { key: 'MOULES_UPDATE_3D_CNC', label: 'Mettre à jour 3D & CNC', description: 'Équipe moule, Conception 3D et Préparation CNC.', category: 'Moules & 3D' },
      { key: 'MOULES_EDIT', label: 'Édition globale Moules', description: 'Droits de modification atelier moules.', category: 'Moules & 3D' },
      { key: 'MOULES_CONTROL', label: 'Contrôle qualité Moule', description: 'Statut À contrôler / Conforme / Non conforme.', category: 'Moules & 3D' },
      { key: 'MOULES_VALIDATE_BE', label: 'Validation finale BE', description: 'Clôturer définitivement le moule et la demande.', category: 'Moules & 3D' },
    ],
  },
  {
    id: 'BONTEX',
    title: 'Surface Bontex (Conso)',
    icon: 'square_foot',
    permissions: [
      { key: 'BONTEX_VIEW', label: 'Consulter Surface Bontex', description: 'Voir le référentiel des surfaces m² et épaisseurs.', category: 'Surface Bontex' },
      { key: 'BONTEX_CREATE', label: 'Ajouter une référence', description: 'Créer une nouvelle fiche surface Bontex.', category: 'Surface Bontex' },
      { key: 'BONTEX_EDIT', label: 'Modifier une référence', description: 'Mettre à jour une surface ou épaisseur.', category: 'Surface Bontex' },
      { key: 'BONTEX_DELETE', label: 'Supprimer une référence', description: 'Supprimer une fiche Bontex.', category: 'Surface Bontex' },
      { key: 'BONTEX_MANAGE', label: 'Gestion globale Bontex', description: 'Droits de gestion du référentiel Bontex.', category: 'Surface Bontex' },
    ],
  },
  {
    id: 'ADMIN',
    title: 'Administration & Gouvernance',
    icon: 'admin_panel_settings',
    permissions: [
      { key: 'ADMIN_VIEW', label: 'Accéder à Administration', description: 'Voir l\'onglet Administration.', category: 'Administration' },
      { key: 'ADMIN_USERS_MANAGE', label: 'Gérer les utilisateurs (CRUD)', description: 'Créer, modifier, désactiver ou supprimer des comptes.', category: 'Administration' },
      { key: 'ADMIN_DEMANDES_EDIT', label: 'Modifier toute demande', description: 'Éditer les demandes enregistrées depuis Admin.', category: 'Administration' },
      { key: 'ADMIN_DEMANDES_DELETE', label: 'Supprimer une demande', description: 'Supprimer définitivement un dossier multi-feuilles.', category: 'Administration' },
      { key: 'ADMIN_UNLOCK_J5', label: 'Déverrouiller J+5', description: 'Débloquer un dossier verrouillé après clôture.', category: 'Administration' },
      { key: 'ADMIN_MATRIX_MANAGE', label: 'Gérer la Matrice d\'accès', description: 'Attribuer ou retirer des permissions par rôle ou utilisateur.', category: 'Administration' },
    ],
  },
];

export const SYSTEM_PERMISSIONS: PermissionItem[] = PERMISSION_MODULES.flatMap((m) => m.permissions);

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  CHARGE_ETUDES: [
    'DASHBOARD_VIEW', 'DASHBOARD_REFRESH', 'DASHBOARD_KPI_DRILLDOWN',
    'DEMANDES_VIEW', 'DEMANDES_MERCH_LOOKUP', 'DEMANDES_CREATE',
    'BONTEX_VIEW', 'BONTEX_CREATE', 'BONTEX_MANAGE',
  ],
  CONCEPTION: [
    'DASHBOARD_VIEW', 'DASHBOARD_REFRESH', 'DASHBOARD_KPI_DRILLDOWN',
    'CONCEPTION_VIEW', 'CONCEPTION_ASSIGN', 'CONCEPTION_UPLOAD', 'CONCEPTION_WITHDRAW',
    'BONTEX_VIEW', 'BONTEX_CREATE', 'BONTEX_EDIT', 'BONTEX_MANAGE',
  ],
  DECOUPE: [
    'DASHBOARD_VIEW', 'DASHBOARD_REFRESH', 'DASHBOARD_KPI_DRILLDOWN',
    'DECOUPE_VIEW', 'DECOUPE_DOWNLOAD', 'DECOUPE_UPDATE', 'DECOUPE_EDIT',
    'BONTEX_VIEW',
  ],
  MOULE: [
    'DASHBOARD_VIEW', 'DASHBOARD_REFRESH', 'DASHBOARD_KPI_DRILLDOWN',
    'MOULES_VIEW', 'MOULES_UPDATE_3D_CNC', 'MOULES_EDIT', 'MOULES_CONTROL',
  ],
  ADMIN_BE: SYSTEM_PERMISSIONS.map((p) => p.key),
};

export const USER_ROLES: { value: UserRole; label: string }[] = [
  { value: 'CHARGE_ETUDES', label: "Chargée d'Études" },
  { value: 'CONCEPTION', label: 'Responsable Conception' },
  { value: 'DECOUPE', label: 'Agent Découpe' },
  { value: 'MOULE', label: 'Équipe Moule' },
  { value: 'ADMIN_BE', label: "Responsable Bureau d'Études (Admin)" },
];

export const ROLE_LABELS: Record<UserRole, string> = {
  CHARGE_ETUDES: "Chargée d'Études",
  CONCEPTION: 'Responsable Conception',
  DECOUPE: 'Agent Découpe',
  MOULE: 'Équipe Moule',
  ADMIN_BE: 'Admin BE',
};

export interface User {
  id: string;
  email: string;
  nomComplet: string;
  role: UserRole;
  actif?: boolean;
  dateCreation?: string;
  avatarUrl?: string;
  permissions?: PermissionKey[];
}

export function getEffectivePermissions(
  user: User | null | undefined,
  roleMatrix?: Partial<Record<UserRole, PermissionKey[]>>
): PermissionKey[] {
  if (!user) return [];
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions;
  }
  if (roleMatrix && Array.isArray(roleMatrix[user.role])) {
    return roleMatrix[user.role]!;
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem('raffia_access_matrix');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<UserRole, PermissionKey[]>>;
        if (Array.isArray(parsed[user.role])) {
          return parsed[user.role]!;
        }
      }
    } catch {
      // Ignorer
    }
  }
  return DEFAULT_ROLE_PERMISSIONS[user.role] ?? [];
}

export interface AppNotification {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'danger';
  dossierCode: string;
  read: boolean;
}

export interface ApiRequest<TPayload = Record<string, unknown>> {
  action: string;
  token: string;
  payload: TPayload;
}

export interface ApiResponse<TData = unknown> {
  success: boolean;
  data?: TData;
  error?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface KpiSummary {
  createdToday: number;
  inConception: number;
  readyForDecoupe: number;
  inDecoupe: number;
  moldsInProgress: number;
  lateCount: number;
  toRelance: number;
  blocked: number;
  moldsToControl: number;
  moldsToValidate: number;
  deliveredThisWeek: number;
}

export type TypeProduit = 'Sac en 1 seul' | 'Sac en panneaux';

export type SupportType =
  | 'Carton'
  | 'Plexi 3mm'
  | 'Plexi 5mm'
  | 'Plexi 10mm'
  | 'Priplaque'
  | 'Viseline';

export const SUPPORT_OPTIONS: SupportType[] = [
  'Carton',
  'Plexi 3mm',
  'Plexi 5mm',
  'Plexi 10mm',
  'Priplaque',
  'Viseline',
];

export type ComplexiteType = 'Simple' | 'Moyenne' | 'Complexe';

export const COMPLEXITE_OPTIONS: {
  value: ComplexiteType;
  label: string;
  delai: string;
}[] = [
  { value: 'Simple', label: 'Simple', delai: '1h ouvrée' },
  { value: 'Moyenne', label: 'Moyenne', delai: '8h ouvrées' },
  { value: 'Complexe', label: 'Complexe', delai: '14h ouvrées' },
];

export type GabaritEnCharge =
  | 'Carton'
  | 'Repassage'
  | 'Moule'
  | 'Contrôle'
  | 'Placement logo'
  | 'Bontex';

export const GABARIT_EN_CHARGE_OPTIONS: GabaritEnCharge[] = [
  'Carton',
  'Repassage',
  'Moule',
  'Contrôle',
  'Placement logo',
  'Bontex',
];

export type StatutConception3D = 'En conception' | 'Terminé' | 'Bloqué';
export const STATUT_CONCEPTION_3D_OPTIONS: StatutConception3D[] = [
  'En conception',
  'Terminé',
  'Bloqué',
];

export type StatutPrepCNC =
  | 'À faire'
  | 'En cours Débitage'
  | 'En cours sur CNC'
  | 'Prêt';
export const STATUT_PREP_CNC_OPTIONS: StatutPrepCNC[] = [
  'À faire',
  'En cours Débitage',
  'En cours sur CNC',
  'Prêt',
];

export type StatutControleMoule = 'À contrôler' | 'Conforme' | 'Non conforme';
export const STATUT_CONTROLE_MOULE_OPTIONS: StatutControleMoule[] = [
  'À contrôler',
  'Conforme',
  'Non conforme',
];

export interface Demande {
  idDemande: string;
  dossierCode: string;
  dateDemande: string;
  codeSylob: string;
  client: string;
  collection: string;
  reference: string;
  demandeur: string;
  typeProduit: string;
  quantite: number;
  optBroderie: boolean;
  optPlacementLogo: boolean;
  optBontex: boolean;
  gabaritsAuto: string;
  support: string;
  precision: string;
  statutGlobal: string;
  cloture: boolean;
  verrouille: boolean;
  enRetard: boolean;
  aRelancer: boolean;
}

export interface Conception {
  idDemande: string;
  dossierCode: string;
  codeSylob: string;
  client: string;
  collection: string;
  reference: string;
  typeProduit: string;
  gabaritsAuto: string;
  responsableConception: string;
  complexite: string;
  datePriseEnCharge: string;
  dateLimite: string;
  statutConception: string;
  fichierNom: string;
  fichierUrl: string;
  dateUpload: string;
  telechargeable: boolean;
  verrouille: boolean;
}

export interface Decoupe {
  idDemande: string;
  dossierCode: string;
  codeSylob: string;
  client: string;
  collection: string;
  reference: string;
  support: string;
  gabaritsAuto: string;
  statutConception: string;
  telechargeable: boolean;
  fichierUrl: string;
  fichierNom: string;
  agentDecoupe: string;
  gabaritEnCharge: string;
  cartonFait: boolean;
  repassageFait: boolean;
  priplaqueFait: boolean;
  controleFait: boolean;
  broderieFait: boolean;
  dateLimiteCarton: string;
  dateLimiteRepassage: string;
  dateLimitePriplaque: string;
  statutDecoupe: string;
  cloture: boolean;
}

export interface Moule {
  idDemande: string;
  dossierCode: string;
  codeSylob: string;
  client: string;
  collection: string;
  reference: string;
  dateReception2D: string;
  datePrevueMoule: string;
  teamMoule: string;
  statutConception3D: string;
  statutPrepCNC: string;
  statutControleMoule: string;
  validationBE: boolean;
  commentaires: string;
  retardJours: number;
  statutGlobal: string;
}

export interface DashboardData {
  kpis: KpiSummary;
  demandes: Demande[];
  conceptions: Conception[];
  decoupes: Decoupe[];
  moules: Moule[];
}

export interface MerchLookupResult {
  codeSylob: string;
  client: string;
  collection: string;
  reference: string;
}

export interface CreateDemandePayload {
  codeSylob: string;
  client: string;
  collection: string;
  reference: string;
  demandeur: string;
  typeProduit: TypeProduit;
  quantite: number;
  optBroderie: boolean;
  optPlacementLogo: boolean;
  optBontex: boolean;
  support: SupportType;
  precision: string;
}

export interface UpdateDemandePayload {
  idDemande: string;
  codeSylob: string;
  client: string;
  collection: string;
  reference: string;
  demandeur: string;
  typeProduit: TypeProduit;
  quantite: number;
  optBroderie: boolean;
  optPlacementLogo: boolean;
  optBontex: boolean;
  support: SupportType;
  precision: string;
  statutGlobal: string;
}

export interface AssignConceptionPayload {
  idDemande: string;
  responsableConception: string;
  complexite: ComplexiteType;
}

export interface UploadConceptionFilePayload {
  idDemande: string;
  dossierCode: string;
  fileName: string;
  mimeType: string;
  base64Content: string;
}

export interface WithdrawConceptionFilePayload {
  idDemande: string;
  status: 'Retiré' | 'Rejeté';
}

export interface UpdateDecoupePayload {
  idDemande: string;
  agentDecoupe: string;
  gabaritEnCharge: string;
  cartonFait: boolean;
  repassageFait: boolean;
  priplaqueFait: boolean;
  controleFait: boolean;
  broderieFait: boolean;
}

export interface UpdateMoulePayload {
  idDemande: string;
  teamMoule: string;
  statutConception3D: string;
  statutPrepCNC: string;
  statutControleMoule: string;
  validationBE: boolean;
  commentaires: string;
}

export interface CreateUserPayload {
  email: string;
  nomComplet: string;
  role: UserRole;
  password: string;
}

export interface UpdateUserPayload {
  id: string;
  email: string;
  nomComplet: string;
  role: UserRole;
  actif: boolean;
  password?: string;
}

export interface UpdateUserPermissionsPayload {
  userId: string;
  permissions: PermissionKey[];
}

export interface UpdateProfilePayload {
  nomComplet: string;
  avatarUrl: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface SurfaceBontexItem {
  id?: string;
  dateAjout?: string;
  client: string;
  reference: string;
  surfaceM2: number;
  epaisseurMm: number;
}

export interface AddSurfaceBontexPayload {
  client: string;
  reference: string;
  surfaceM2: number;
  epaisseurMm: number;
}

export const EMPTY_KPIS: KpiSummary = {
  createdToday: 0,
  inConception: 0,
  readyForDecoupe: 0,
  inDecoupe: 0,
  moldsInProgress: 0,
  lateCount: 0,
  toRelance: 0,
  blocked: 0,
  moldsToControl: 0,
  moldsToValidate: 0,
  deliveredThisWeek: 0,
};

export function parseApiDate(value: string | number | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const trimmed = String(value).trim();
  if (!trimmed) return null;

  const frMatch = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(trimmed);
  if (frMatch) {
    const [, dd, mm, yyyy, hh = '00', min = '00', ss = '00'] = frMatch;
    const d = new Date(
      Number(yyyy),
      Number(mm) - 1,
      Number(dd),
      Number(hh),
      Number(min),
      Number(ss)
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDateFr(value: string | number | Date | null | undefined): string {
  const d = parseApiDate(value);
  if (!d) {
    return value ? String(value) : '—';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDateOnlyFr(value: string | number | Date | null | undefined): string {
  const d = parseApiDate(value);
  if (!d) {
    return value ? String(value) : '—';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function buildDossierCode(
  codeSylob: string,
  client: string,
  collection: string,
  reference: string
): string {
  const clean = (s: string) =>
    s
      .trim()
      .toUpperCase()
      .replaceAll(/\s+/g, '_')
      .replaceAll(/[^A-Z0-9_-]/g, '');

  const parts = [clean(codeSylob), clean(client), clean(collection), clean(reference)].filter(
    (p) => p.length > 0
  );
  return parts.length > 0 ? parts.join('_') : '00000000_CLIENT_COLLECTION_REF';
}

export function computeGabaritsAuto(
  typeProduit: TypeProduit | string,
  optBroderie: boolean,
  optPlacementLogo: boolean,
  optBontex: boolean
): string {
  const base =
    typeProduit === 'Sac en 1 seul'
      ? 'Carton, Repassage, Moule vues complets'
      : 'Carton complet, Repassage de chaque et Final, Contrôle';

  const extras: string[] = [];
  if (optBroderie) extras.push('Broderie');
  if (optPlacementLogo) extras.push('Placement logo');
  if (optBontex) extras.push('Bontex');

  return extras.length > 0 ? `${base}, ${extras.join(', ')}` : base;
}