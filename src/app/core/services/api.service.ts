import { Injectable, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import {
  AddSurfaceBontexPayload,
  ApiRequest,
  ApiResponse,
  AppNotification,
  AssignConceptionPayload,
  ChangePasswordPayload,
  Conception,
  CreateDemandePayload,
  CreateUserPayload,
  DashboardData,
  Decoupe,
  Demande,
  EMPTY_KPIS,
  KpiSummary,
  LoginPayload,
  LoginResponse,
  MerchLookupResult,
  Moule,
  PermissionKey,
  SurfaceBontexItem,
  UpdateDecoupePayload,
  UpdateDemandePayload,
  UpdateMoulePayload,
  UpdateProfilePayload,
  UpdateUserPayload,
  UpdateUserPermissionsPayload,
  UploadConceptionFilePayload,
  User,
  UserRole,
  WithdrawConceptionFilePayload,
} from '../models/raffia.models';
import { LoadingService } from './loading.service';

type RawRecord = Record<string, unknown>;

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly loader = inject(LoadingService);
  private readonly apiUrl = environment.apiUrl;
  private readonly sessionToken = signal<string>('');
  private unauthorizedHandler: (() => void) | null = null;

  private dashboardCache: DashboardData | null = null;
  private dashboardCacheTime = 0;
  private dashboardInFlight: Promise<DashboardData> | null = null;
  private readonly CACHE_TTL_MS = 60000;

  setSessionToken(token: string | null): void {
    this.sessionToken.set(token ?? '');
    if (!token) {
      this.invalidateCache();
    }
  }

  invalidateCache(): void {
    this.dashboardCache = null;
    this.dashboardCacheTime = 0;
  }

  registerUnauthorizedHandler(handler: () => void): void {
    this.unauthorizedHandler = handler;
  }

  async post<TData, TPayload = Record<string, unknown>>(
    action: string,
    payload: TPayload = {} as TPayload,
    silent = false
  ): Promise<TData> {
    const body: ApiRequest<TPayload> = {
      action,
      token: this.sessionToken(),
      payload,
    };

    if (!silent) this.loader.start();

    try {
      let response: Response;
      try {
        response = await fetch(this.apiUrl, {
          method: 'POST',
          redirect: 'follow',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: JSON.stringify(body),
        });
      } catch {
        throw new Error(
          'Impossible de joindre le serveur Google Apps Script. Vérifiez votre connexion internet.'
        );
      }

      if (!response.ok) {
        throw new Error(`Erreur réseau (${response.status}). Veuillez réessayer.`);
      }

      let parsed: ApiResponse<TData>;
      try {
        const text = await response.text();
        parsed = JSON.parse(text) as ApiResponse<TData>;
      } catch {
        throw new Error('Réponse invalide reçue du serveur Google Apps Script.');
      }

      if (!parsed.success) {
        const message = parsed.error || 'Une erreur serveur est survenue.';
        const lower = message.toLowerCase();
        if (
          action !== 'login' &&
          (lower.includes('token') ||
            lower.includes('session') ||
            lower.includes('non autoris') ||
            lower.includes('authentif'))
        ) {
          this.unauthorizedHandler?.();
        }
        throw new Error(message);
      }

      return parsed.data as TData;
    } finally {
      if (!silent) this.loader.stop();
    }
  }

  async login(payload: LoginPayload): Promise<LoginResponse> {
    this.invalidateCache();
    const raw = await this.post<RawRecord, LoginPayload>('login', payload);
    const userRaw = (raw['user'] as RawRecord) ?? {};
    return {
      token: this.str(raw, ['token', 'TOKEN']),
      user: this.normalizeUser(userRaw),
    };
  }

  async getMySession(): Promise<User> {
    const raw = await this.post<RawRecord>('getMySession', {}, true);
    return this.normalizeUser(raw ?? {});
  }

  async logout(): Promise<void> {
    this.invalidateCache();
    await this.post<unknown>('logout', {});
  }

  async getRoleMatrix(): Promise<Record<UserRole, PermissionKey[]>> {
    return this.post<Record<UserRole, PermissionKey[]>>('getRoleMatrix', {}, true);
  }

  async saveRoleMatrix(matrix: Record<UserRole, PermissionKey[]>): Promise<Record<UserRole, PermissionKey[]>> {
    return this.post<Record<UserRole, PermissionKey[]>>('saveRoleMatrix', { matrix });
  }

  async getDashboardData(forceRefresh = false): Promise<DashboardData> {
    const isFresh =
      this.dashboardCache !== null &&
      Date.now() - this.dashboardCacheTime < this.CACHE_TTL_MS;

    if (!forceRefresh && isFresh && this.dashboardCache) {
      return this.dashboardCache;
    }

    if (this.dashboardInFlight && !forceRefresh) {
      return this.dashboardInFlight;
    }

    this.dashboardInFlight = this.post<RawRecord>('getDashboardData', {})
      .then((raw) => {
        const demandes = this.arr(raw['demandes']).map((r) => this.normalizeDemande(r));
        const demandeById = new Map<string, Demande>(
          demandes.map((d) => [d.idDemande, d])
        );

        const conceptions = this.arr(raw['conceptions']).map((r) => {
          const c = this.normalizeConception(r);
          const dem = demandeById.get(c.idDemande);
          if (!dem) return c;
          return {
            ...c,
            client: c.client || dem.client,
            collection: c.collection || dem.collection,
            reference: c.reference || dem.reference,
            typeProduit: c.typeProduit || dem.typeProduit,
            gabaritsAuto: c.gabaritsAuto || dem.gabaritsAuto,
            verrouille: c.verrouille || dem.verrouille,
          };
        });
        const conceptionById = new Map<string, Conception>(
          conceptions.map((c) => [c.idDemande, c])
        );

        const decoupes = this.arr(raw['decoupes']).map((r) => {
          const dec = this.normalizeDecoupe(r);
          const dem = demandeById.get(dec.idDemande);
          const con = conceptionById.get(dec.idDemande);
          const statutConception = dec.statutConception || con?.statutConception || '';
          const telechargeable =
            dec.telechargeable ||
            Boolean(con?.telechargeable) ||
            statutConception.toLowerCase().includes('validé pour découpe');

          return {
            ...dec,
            client: dec.client || dem?.client || '',
            collection: dec.collection || dem?.collection || '',
            reference: dec.reference || dem?.reference || '',
            support: dec.support || dem?.support || '',
            gabaritsAuto: dec.gabaritsAuto || dem?.gabaritsAuto || '',
            cloture: dec.cloture || Boolean(dem?.cloture),
            statutConception,
            telechargeable,
            fichierUrl: dec.fichierUrl || con?.fichierUrl || '',
            fichierNom: dec.fichierNom || con?.fichierNom || '',
          };
        });

        const moules = this.arr(raw['moules']).map((r) => {
          const m = this.normalizeMoule(r);
          const dem = demandeById.get(m.idDemande);
          if (!dem) return m;
          return {
            ...m,
            client: m.client || dem.client,
            collection: m.collection || dem.collection,
            reference: m.reference || dem.reference,
            statutGlobal: m.statutGlobal || dem.statutGlobal,
          };
        });

        const normalized: DashboardData = {
          kpis: this.normalizeKpis((raw['kpis'] as RawRecord) ?? {}),
          demandes,
          conceptions,
          decoupes,
          moules,
        };
        this.dashboardCache = normalized;
        this.dashboardCacheTime = Date.now();
        return normalized;
      })
      .finally(() => {
        this.dashboardInFlight = null;
      });

    return this.dashboardInFlight;
  }

  async lookupMerch(codeSylob: string): Promise<MerchLookupResult | null> {
    const raw = await this.post<RawRecord | null>('lookupMerch', { codeSylob });
    if (!raw || typeof raw !== 'object') return null;
    const client = this.str(raw, ['client', 'CLIENT']);
    const collection = this.str(raw, ['collection', 'COLLECTION']);
    const reference = this.str(raw, ['reference', 'REFERENCE']);
    if (!client && !collection && !reference) return null;
    return {
      codeSylob: this.str(raw, ['codeSylob', 'CODE_SYLOB']) || codeSylob,
      client,
      collection,
      reference,
    };
  }

  async createDemande(payload: CreateDemandePayload): Promise<Demande> {
    const raw = await this.post<RawRecord, CreateDemandePayload>('createDemande', payload);
    this.invalidateCache();
    return this.normalizeDemande(raw ?? {});
  }

  async updateDemande(payload: UpdateDemandePayload): Promise<Demande> {
    const raw = await this.post<RawRecord, UpdateDemandePayload>('updateDemande', payload);
    this.invalidateCache();
    return this.normalizeDemande(raw ?? {});
  }

  async deleteDemande(idDemande: string): Promise<unknown> {
    const res = await this.post<unknown>('deleteDemande', { idDemande });
    this.invalidateCache();
    return res;
  }

  async assignConception(payload: AssignConceptionPayload): Promise<unknown> {
    const res = await this.post<unknown, AssignConceptionPayload>('assignConception', payload);
    this.invalidateCache();
    return res;
  }

  async uploadConceptionFile(payload: UploadConceptionFilePayload): Promise<unknown> {
    const res = await this.post<unknown, UploadConceptionFilePayload>('uploadConceptionFile', payload);
    this.invalidateCache();
    return res;
  }

  async withdrawConceptionFile(payload: WithdrawConceptionFilePayload): Promise<unknown> {
    const res = await this.post<unknown, WithdrawConceptionFilePayload>('withdrawConceptionFile', payload);
    this.invalidateCache();
    return res;
  }

  async updateDecoupe(payload: UpdateDecoupePayload): Promise<unknown> {
    const res = await this.post<unknown, UpdateDecoupePayload>('updateDecoupe', payload);
    this.invalidateCache();
    return res;
  }

  async updateMoule(payload: UpdateMoulePayload): Promise<unknown> {
    const res = await this.post<unknown, UpdateMoulePayload>('updateMoule', payload);
    this.invalidateCache();
    return res;
  }

  async unlockDemande(idDemande: string): Promise<unknown> {
    const res = await this.post<unknown>('unlockDemande', { idDemande });
    this.invalidateCache();
    return res;
  }

  async getUsers(): Promise<User[]> {
    const raw = await this.post<unknown>('getUsers', {});
    const list = Array.isArray(raw) ? raw : (raw as RawRecord | null)?.['users'];
    return this.arr(list).map((r) => this.normalizeUser(r));
  }

  async createUser(payload: CreateUserPayload): Promise<User> {
    const raw = await this.post<RawRecord, CreateUserPayload>('createUser', payload);
    return this.normalizeUser(raw ?? {});
  }

  async updateUser(payload: UpdateUserPayload): Promise<User> {
    const raw = await this.post<RawRecord, UpdateUserPayload>('updateUser', payload);
    return this.normalizeUser(raw ?? {});
  }

  async updateUserPermissions(payload: UpdateUserPermissionsPayload): Promise<unknown> {
    return this.post<unknown, UpdateUserPermissionsPayload>('updateUserPermissions', payload);
  }

  async deleteUser(id: string): Promise<unknown> {
    return this.post<unknown>('deleteUser', { id });
  }

  async updateProfile(payload: UpdateProfilePayload): Promise<User> {
    const raw = await this.post<RawRecord, UpdateProfilePayload>('updateProfile', payload);
    return this.normalizeUser(raw ?? {});
  }

  async changePassword(payload: ChangePasswordPayload): Promise<unknown> {
    return this.post<unknown, ChangePasswordPayload>('changePassword', payload);
  }

  async getNotifications(): Promise<AppNotification[]> {
    const raw = await this.post<unknown>('getNotifications', {}, true);
    return this.arr(raw).map((r) => ({
      id: this.str(r, ['id', 'ID']),
      timestamp: this.str(r, ['timestamp', 'TIMESTAMP']),
      title: this.str(r, ['title', 'TITLE']),
      message: this.str(r, ['message', 'MESSAGE']),
      type: (this.str(r, ['type', 'TYPE']) as AppNotification['type']) || 'info',
      dossierCode: this.str(r, ['dossierCode', 'DOSSIER_CODE']),
      read: this.bool(r, ['read', 'READ']),
    }));
  }

  async markNotificationRead(id: string): Promise<unknown> {
    return this.post<unknown>('markNotificationRead', { id }, true);
  }

  async markAllNotificationsRead(): Promise<unknown> {
    return this.post<unknown>('markAllNotificationsRead', {}, true);
  }

  async getSurfaceBontex(): Promise<SurfaceBontexItem[]> {
    const raw = await this.post<unknown>('getSurfaceBontex', {});
    const list = Array.isArray(raw)
      ? raw
      : (raw as RawRecord | null)?.['items'] ??
        (raw as RawRecord | null)?.['surfaces'];
    return this.arr(list).map((r) => this.normalizeSurfaceBontex(r));
  }

  async addSurfaceBontex(payload: AddSurfaceBontexPayload): Promise<SurfaceBontexItem> {
    const raw = await this.post<RawRecord, AddSurfaceBontexPayload>('addSurfaceBontex', payload);
    return this.normalizeSurfaceBontex(raw ?? {});
  }

  async updateSurfaceBontex(payload: {
    id: string;
    client: string;
    reference: string;
    surfaceM2: number;
    epaisseurMm: number;
  }): Promise<SurfaceBontexItem> {
    const raw = await this.post<RawRecord>('updateSurfaceBontex', payload);
    return this.normalizeSurfaceBontex(raw ?? {});
  }

  async deleteSurfaceBontex(id: string): Promise<unknown> {
    return this.post<unknown>('deleteSurfaceBontex', { id });
  }

  private arr(val: unknown): RawRecord[] {
    return Array.isArray(val) ? (val as RawRecord[]) : [];
  }

  private str(obj: RawRecord, keys: string[]): string {
    for (const k of keys) {
      const v = obj[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        return String(v);
      }
    }
    return '';
  }

  private num(obj: RawRecord, keys: string[], fallback = 0): number {
    for (const k of keys) {
      const v = obj[k];
      if (v !== undefined && v !== null && v !== '') {
        const parsed = Number(String(v).replace(',', '.'));
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
    return fallback;
  }

  private bool(obj: RawRecord, keys: string[]): boolean {
    for (const k of keys) {
      const v = obj[k];
      if (typeof v === 'boolean') return v;
      if (typeof v === 'number') return v !== 0;
      if (typeof v === 'string') {
        const norm = v.trim().toLowerCase();
        if (['true', 'oui', '1', 'yes', 'vrai', 'x', 'validé'].includes(norm)) {
          return true;
        }
        if (['false', 'non', '0', 'no', 'faux', ''].includes(norm)) {
          return false;
        }
      }
    }
    return false;
  }

  private normalizeUser(r: RawRecord): User {
    const roleRaw = this.str(r, ['role', 'ROLE']) as UserRole;
    const rawPerms = r['permissions'] ?? r['PERMISSIONS'];
    let permissions: PermissionKey[] = [];
    if (Array.isArray(rawPerms)) {
      permissions = rawPerms as PermissionKey[];
    } else if (typeof rawPerms === 'string' && rawPerms.trim()) {
      try {
        const parsed = JSON.parse(rawPerms);
        if (Array.isArray(parsed)) permissions = parsed as PermissionKey[];
      } catch {
        permissions = [];
      }
    }

    return {
      id: this.str(r, ['id', 'ID', 'idUser', 'ID_USER']),
      email: this.str(r, ['email', 'EMAIL']),
      nomComplet: this.str(r, ['nomComplet', 'NOM_COMPLET', 'nom', 'name']),
      role: roleRaw || 'CHARGE_ETUDES',
      actif: r['actif'] !== undefined ? this.bool(r, ['actif', 'ACTIF']) : true,
      dateCreation: this.str(r, ['dateCreation', 'DATE_CREATION']),
      avatarUrl: this.str(r, ['avatarUrl', 'AVATAR_URL']),
      permissions,
    };
  }

  private normalizeKpis(r: RawRecord): KpiSummary {
    return {
      createdToday: this.num(r, ['createdToday', 'CREATED_TODAY'], EMPTY_KPIS.createdToday),
      inConception: this.num(r, ['inConception', 'IN_CONCEPTION'], EMPTY_KPIS.inConception),
      readyForDecoupe: this.num(r, ['readyForDecoupe', 'READY_FOR_DECOUPE'], EMPTY_KPIS.readyForDecoupe),
      inDecoupe: this.num(r, ['inDecoupe', 'IN_DECOUPE'], EMPTY_KPIS.inDecoupe),
      moldsInProgress: this.num(r, ['moldsInProgress', 'MOLDS_IN_PROGRESS'], EMPTY_KPIS.moldsInProgress),
      lateCount: this.num(r, ['lateCount', 'LATE_COUNT'], EMPTY_KPIS.lateCount),
      toRelance: this.num(r, ['toRelance', 'TO_RELANCE'], EMPTY_KPIS.toRelance),
      blocked: this.num(r, ['blocked', 'BLOCKED'], EMPTY_KPIS.blocked),
      moldsToControl: this.num(r, ['moldsToControl', 'MOLDS_TO_CONTROL'], EMPTY_KPIS.moldsToControl),
      moldsToValidate: this.num(r, ['moldsToValidate', 'MOLDS_TO_VALIDATE'], EMPTY_KPIS.moldsToValidate),
      deliveredThisWeek: this.num(r, ['deliveredThisWeek', 'DELIVERED_THIS_WEEK'], EMPTY_KPIS.deliveredThisWeek),
    };
  }

  private normalizeDemande(r: RawRecord): Demande {
    const statut = this.str(r, ['statutGlobal', 'STATUT_GLOBAL', 'statut', 'STATUT']);
    return {
      idDemande: this.str(r, ['idDemande', 'ID_DEMANDE', 'id', 'ID']),
      dossierCode: this.str(r, ['dossierCode', 'DOSSIER_CODE']),
      dateDemande: this.str(r, ['dateDemande', 'DATE_DEMANDE', 'createdAt', 'DATE_CREATION']),
      codeSylob: this.str(r, ['codeSylob', 'CODE_SYLOB']),
      client: this.str(r, ['client', 'CLIENT']),
      collection: this.str(r, ['collection', 'COLLECTION']),
      reference: this.str(r, ['reference', 'REFERENCE']),
      demandeur: this.str(r, ['demandeur', 'DEMANDEUR']),
      typeProduit: this.str(r, ['typeProduit', 'TYPE_PRODUIT']),
      quantite: this.num(r, ['quantite', 'QUANTITE'], 1),
      optBroderie: this.bool(r, ['optBroderie', 'OPT_BRODERIE', 'broderie', 'BRODERIE']),
      optPlacementLogo: this.bool(r, ['optPlacementLogo', 'OPT_PLACEMENT_LOGO', 'placementLogo', 'PLACEMENT_LOGO']),
      optBontex: this.bool(r, ['optBontex', 'OPT_BONTEX', 'bontex', 'BONTEX']),
      gabaritsAuto: this.str(r, ['gabaritsAuto', 'GABARITS_AUTO', 'gabarits', 'GABARITS']),
      support: this.str(r, ['support', 'SUPPORT']),
      precision: this.str(r, ['precision', 'PRECISION', 'precisions']),
      statutGlobal: statut || 'Nouvelle',
      cloture: this.bool(r, ['cloture', 'CLOTURE']) || statut.toUpperCase().includes('CLOTUR'),
      verrouille: this.bool(r, ['verrouille', 'VERROUILLE']),
      enRetard: this.bool(r, ['enRetard', 'EN_RETARD']),
      aRelancer: this.bool(r, ['aRelancer', 'A_RELANCER']),
    };
  }

  private normalizeConception(r: RawRecord): Conception {
    return {
      idDemande: this.str(r, ['idDemande', 'ID_DEMANDE', 'id', 'ID']),
      dossierCode: this.str(r, ['dossierCode', 'DOSSIER_CODE']),
      codeSylob: this.str(r, ['codeSylob', 'CODE_SYLOB']),
      client: this.str(r, ['client', 'CLIENT']),
      collection: this.str(r, ['collection', 'COLLECTION']),
      reference: this.str(r, ['reference', 'REFERENCE']),
      typeProduit: this.str(r, ['typeProduit', 'TYPE_PRODUIT']),
      gabaritsAuto: this.str(r, ['gabaritsAuto', 'GABARITS_AUTO']),
      responsableConception: this.str(r, ['responsableConception', 'RESPONSABLE_CONCEPTION']),
      complexite: this.str(r, ['complexite', 'COMPLEXITE']),
      datePriseEnCharge: this.str(r, ['datePriseEnCharge', 'DATE_PRISE_EN_CHARGE', 'DATE_DEBUT']),
      dateLimite: this.str(r, ['dateLimite', 'DATE_LIMITE', 'DATE_LIMITE_CONCEPTION']),
      statutConception: this.str(r, ['statutConception', 'STATUT_CONCEPTION', 'STATUT_FICHIER', 'statut', 'STATUT']) || 'À prendre en charge',
      fichierNom: this.str(r, ['fichierNom', 'FICHIER_NOM', 'fileName']),
      fichierUrl: this.str(r, ['fichierUrl', 'FICHIER_URL', 'fileUrl']),
      dateUpload: this.str(r, ['dateUpload', 'DATE_UPLOAD']),
      telechargeable: this.bool(r, ['telechargeable', 'TELECHARGEABLE']),
      verrouille: this.bool(r, ['verrouille', 'VERROUILLE']),
    };
  }

  private normalizeDecoupe(r: RawRecord): Decoupe {
    const statutConception = this.str(r, ['statutConception', 'STATUT_CONCEPTION', 'STATUT_FICHIER']);
    const telechargeable =
      this.bool(r, ['telechargeable', 'TELECHARGEABLE']) ||
      statutConception.toLowerCase().includes('validé pour découpe');
    return {
      idDemande: this.str(r, ['idDemande', 'ID_DEMANDE', 'id', 'ID']),
      dossierCode: this.str(r, ['dossierCode', 'DOSSIER_CODE']),
      codeSylob: this.str(r, ['codeSylob', 'CODE_SYLOB']),
      client: this.str(r, ['client', 'CLIENT']),
      collection: this.str(r, ['collection', 'COLLECTION']),
      reference: this.str(r, ['reference', 'REFERENCE']),
      support: this.str(r, ['support', 'SUPPORT']),
      gabaritsAuto: this.str(r, ['gabaritsAuto', 'GABARITS_AUTO']),
      statutConception,
      telechargeable,
      fichierUrl: this.str(r, ['fichierUrl', 'FICHIER_URL']),
      fichierNom: this.str(r, ['fichierNom', 'FICHIER_NOM']),
      agentDecoupe: this.str(r, ['agentDecoupe', 'AGENT_DECOUPE']),
      gabaritEnCharge: this.str(r, ['gabaritEnCharge', 'GABARIT_EN_CHARGE']),
      cartonFait: this.bool(r, ['cartonFait', 'CARTON_FAIT']),
      repassageFait: this.bool(r, ['repassageFait', 'REPASSAGE_FAIT']),
      priplaqueFait: this.bool(r, ['priplaqueFait', 'PRIPLAQUE_FAIT']),
      controleFait: this.bool(r, ['controleFait', 'CONTROLE_FAIT']),
      broderieFait: this.bool(r, ['broderieFait', 'BRODERIE_FAIT']),
      dateLimiteCarton: this.str(r, ['dateLimiteCarton', 'DATE_LIMITE_CARTON']),
      dateLimiteRepassage: this.str(r, ['dateLimiteRepassage', 'DATE_LIMITE_REPASSAGE']),
      dateLimitePriplaque: this.str(r, ['dateLimitePriplaque', 'DATE_LIMITE_PRIPLAQUE']),
      statutDecoupe: this.str(r, ['statutDecoupe', 'STATUT_DECOUPE', 'statut', 'STATUT']) || 'En attente',
      cloture: this.bool(r, ['cloture', 'CLOTURE']),
    };
  }

  private normalizeMoule(r: RawRecord): Moule {
    return {
      idDemande: this.str(r, ['idDemande', 'ID_DEMANDE', 'id', 'ID']),
      dossierCode: this.str(r, ['dossierCode', 'DOSSIER_CODE']),
      codeSylob: this.str(r, ['codeSylob', 'CODE_SYLOB']),
      client: this.str(r, ['client', 'CLIENT']),
      collection: this.str(r, ['collection', 'COLLECTION']),
      reference: this.str(r, ['reference', 'REFERENCE']),
      dateReception2D: this.str(r, ['dateReception2D', 'DATE_RECEPTION_2D']),
      datePrevueMoule: this.str(r, ['datePrevueMoule', 'DATE_PREVUE_MOULE']),
      teamMoule: this.str(r, ['teamMoule', 'TEAM_MOULE']),
      statutConception3D: this.str(r, ['statutConception3D', 'STATUT_CONCEPTION_3D']) || 'En conception',
      statutPrepCNC: this.str(r, ['statutPrepCNC', 'STATUT_PREP_CNC']) || 'À faire',
      statutControleMoule: this.str(r, ['statutControleMoule', 'STATUT_CONTROLE_MOULE']) || 'À contrôler',
      validationBE: this.bool(r, ['validationBE', 'VALIDATION_BE']),
      commentaires: this.str(r, ['commentaires', 'COMMENTAIRES']),
      retardJours: this.num(r, ['retardJours', 'RETARD_JOURS'], 0),
      statutGlobal: this.str(r, ['statutGlobal', 'STATUT_GLOBAL', 'statut', 'STATUT']),
    };
  }

  private normalizeSurfaceBontex(r: RawRecord): SurfaceBontexItem {
    return {
      id: this.str(r, ['id', 'ID']),
      dateAjout: this.str(r, ['dateAjout', 'DATE_AJOUT', 'date', 'DATE']),
      client: this.str(r, ['client', 'CLIENT']),
      reference: this.str(r, ['reference', 'REFERENCE']),
      surfaceM2: this.num(r, ['surfaceM2', 'SURFACE_M2'], 0),
      epaisseurMm: this.num(r, ['epaisseurMm', 'EPAISSEUR_MM'], 0),
    };
  }
}