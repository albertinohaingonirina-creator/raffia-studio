import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { startWith } from 'rxjs';
import {
  DEFAULT_ROLE_PERMISSIONS,
  Demande,
  PERMISSION_MODULES,
  PermissionKey,
  ROLE_LABELS,
  SUPPORT_OPTIONS,
  SupportType,
  SystemPermission,
  TypeProduit,
  USER_ROLES,
  User,
  UserRole,
  buildDossierCode,
  computeGabaritsAuto,
  formatDateFr,
  getEffectivePermissions,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { DraggableModalDirective } from '../../shared/directives/draggable-modal.directive';

type AdminTab = 'USERS' | 'MATRIX' | 'DEMANDES' | 'LOCKED';
type MatrixMode = 'ROLE' | 'USER';

@Component({
  selector: 'app-admin',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    StatusBadgeComponent,
    DraggableModalDirective,
  ],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly roles = USER_ROLES;
  readonly permissionModules = PERMISSION_MODULES;
  readonly supportOptions = SUPPORT_OPTIONS;
  readonly typeProduitOptions: TypeProduit[] = ['Sac en 1 seul', 'Sac en panneaux'];

  readonly activeTab = signal<AdminTab>('USERS');
  readonly matrixMode = signal<MatrixMode>('ROLE');
  readonly matrixUserId = signal<string>('');
  readonly matrixUserPerms = signal<PermissionKey[]>([]);

  readonly loading = signal(false);
  readonly savingUser = signal(false);
  readonly savingDemande = signal(false);
  readonly savingUserPerms = signal(false);
  readonly savingMatrix = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly showPassword = signal(false);

  readonly userModalOpen = signal(false);
  readonly editingUser = signal<User | null>(null);

  readonly permsModalOpen = signal(false);
  readonly targetingUser = signal<User | null>(null);
  readonly selectedUserPerms = signal<SystemPermission[]>([]);

  readonly demandeModalOpen = signal(false);
  readonly editingDemande = signal<Demande | null>(null);

  readonly users = signal<User[]>([]);
  readonly demandes = signal<Demande[]>([]);
  readonly accessMatrix = signal<Record<UserRole, PermissionKey[]>>({
    ...DEFAULT_ROLE_PERMISSIONS,
  });

  readonly matrixSelectedUser = computed(() =>
    this.users().find((u) => u.id === this.matrixUserId()) ?? null
  );

  readonly demandeSearchControl = new FormControl('', { nonNullable: true });
  readonly demandeSearch = toSignal(
    this.demandeSearchControl.valueChanges.pipe(startWith('')),
    { initialValue: '' }
  );

  readonly lockedDemandes = computed(() =>
    this.demandes().filter((d) => d.verrouille)
  );

  readonly filteredDemandes = computed(() => {
    const q = this.demandeSearch().trim().toLowerCase();
    if (!q) return this.demandes();
    return this.demandes().filter(
      (d) =>
        d.codeSylob.toLowerCase().includes(q) ||
        d.dossierCode.toLowerCase().includes(q) ||
        d.client.toLowerCase().includes(q) ||
        d.reference.toLowerCase().includes(q) ||
        d.demandeur.toLowerCase().includes(q)
    );
  });

  readonly userForm = this.fb.nonNullable.group({
    nomComplet: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    role: ['CHARGE_ETUDES' as UserRole, [Validators.required]],
    actif: [true],
    password: [''],
  });

  readonly demandeForm = this.fb.nonNullable.group({
    codeSylob: ['', [Validators.required]],
    client: ['', [Validators.required]],
    collection: ['', [Validators.required]],
    reference: ['', [Validators.required]],
    demandeur: ['', [Validators.required]],
    typeProduit: ['Sac en 1 seul' as TypeProduit, [Validators.required]],
    quantite: [1, [Validators.required, Validators.min(1)]],
    support: ['Carton' as SupportType, [Validators.required]],
    optBroderie: [false],
    optPlacementLogo: [false],
    optBontex: [false],
    statutGlobal: ['', [Validators.required]],
    precision: [''],
  });

  private readonly demandeFormVal = toSignal(
    this.demandeForm.valueChanges.pipe(startWith(this.demandeForm.getRawValue())),
    { initialValue: this.demandeForm.getRawValue() }
  );

  readonly previewDossierCode = computed(() => {
    const v = this.demandeFormVal();
    return buildDossierCode(
      v.codeSylob ?? '',
      v.client ?? '',
      v.collection ?? '',
      v.reference ?? ''
    );
  });

  readonly previewGabarits = computed(() => {
    const v = this.demandeFormVal();
    return computeGabaritsAuto(
      v.typeProduit ?? 'Sac en 1 seul',
      Boolean(v.optBroderie),
      Boolean(v.optPlacementLogo),
      Boolean(v.optBontex)
    );
  });

  ngOnInit(): void {
    this.loadMatrixFromStorage();
    void this.loadAll(false);
  }

  setTab(tab: AdminTab): void {
    this.activeTab.set(tab);
  }

  setMatrixMode(mode: MatrixMode): void {
    this.matrixMode.set(mode);
    if (mode === 'USER' && !this.matrixUserId() && this.users().length > 0) {
      this.selectMatrixUser(this.users()[0].id);
    }
  }

  selectMatrixUser(userId: string): void {
    this.matrixUserId.set(userId);
    const u = this.users().find((item) => item.id === userId);
    if (u) {
      this.matrixUserPerms.set([...getEffectivePermissions(u, this.accessMatrix())]);
    } else {
      this.matrixUserPerms.set([]);
    }
  }

  onMatrixUserSelectChange(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.selectMatrixUser(id);
  }

  isMatrixUserPermChecked(perm: PermissionKey): boolean {
    return this.matrixUserPerms().includes(perm);
  }

  toggleMatrixUserPerm(perm: PermissionKey, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.matrixUserPerms.update((list) => {
      if (checked && !list.includes(perm)) return [...list, perm];
      if (!checked && list.includes(perm)) return list.filter((p) => p !== perm);
      return list;
    });
  }

  hasCustomPermissions(u: User): boolean {
    return Array.isArray(u.permissions) && u.permissions.length > 0;
  }

  async saveMatrixUserPermissions(): Promise<void> {
    const u = this.matrixSelectedUser();
    if (!u) return;

    this.savingUserPerms.set(true);
    try {
      await this.api.updateUserPermissions({
        userId: u.id,
        permissions: this.matrixUserPerms(),
      });
      this.toast.success('Droits enregistrés', `Permissions appliquées à ${u.nomComplet}.`);
      const updated = await this.api.getUsers();
      this.users.set(updated);
      this.selectMatrixUser(u.id);
      if (u.id === this.auth.user()?.id) {
        await this.auth.refreshSession();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur enregistrement droits.';
      this.toast.error('Erreur', msg);
    } finally {
      this.savingUserPerms.set(false);
    }
  }

  async resetMatrixUserToRole(): Promise<void> {
    const u = this.matrixSelectedUser();
    if (!u) return;

    const accepted = await this.confirm.open({
      title: 'Réinitialiser selon le rôle ?',
      message: `${u.nomComplet} héritera à nouveau des droits par défaut de son rôle (${this.getRoleLabel(u.role)}).`,
      confirmLabel: 'Réinitialiser',
      cancelLabel: 'Annuler',
      variant: 'warning',
    });
    if (!accepted) return;

    this.savingUserPerms.set(true);
    try {
      await this.api.updateUserPermissions({ userId: u.id, permissions: [] });
      this.toast.info('Droits réinitialisés', `${u.nomComplet} suit désormais son rôle.`);
      const updated = await this.api.getUsers();
      this.users.set(updated);
      this.selectMatrixUser(u.id);
      if (u.id === this.auth.user()?.id) {
        await this.auth.refreshSession();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur réinitialisation.';
      this.toast.error('Erreur', msg);
    } finally {
      this.savingUserPerms.set(false);
    }
  }

  private loadMatrixFromStorage(): void {
    if (!this.isBrowser) return;
    try {
      const saved = localStorage.getItem('raffia_access_matrix');
      if (saved) {
        this.accessMatrix.set(JSON.parse(saved) as Record<UserRole, PermissionKey[]>);
      }
    } catch {
      this.accessMatrix.set({ ...DEFAULT_ROLE_PERMISSIONS });
    }
  }

  async saveMatrix(): Promise<void> {
    this.savingMatrix.set(true);
    try {
      const saved = await this.api.saveRoleMatrix(this.accessMatrix());
      if (this.isBrowser) {
        localStorage.setItem('raffia_access_matrix', JSON.stringify(saved));
      }
      await this.auth.refreshSession();
      this.toast.success('Matrice enregistrée', 'Les droits par rôle ont été synchronisés dans Google Sheets.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Impossible d’enregistrer la matrice.';
      this.toast.error('Erreur', msg);
    } finally {
      this.savingMatrix.set(false);
    }
  }

  hasPermissionInMatrix(role: UserRole, perm: PermissionKey): boolean {
    const list = this.accessMatrix()[role] || [];
    return list.includes(perm);
  }

  toggleMatrixPermission(role: UserRole, perm: PermissionKey, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.accessMatrix.update((mat) => {
      const currentList = [...(mat[role] || [])];
      if (checked && !currentList.includes(perm)) {
        currentList.push(perm);
      } else if (!checked && currentList.includes(perm)) {
        const idx = currentList.indexOf(perm);
        currentList.splice(idx, 1);
      }
      return { ...mat, [role]: currentList };
    });
  }

  async loadAll(forceRefresh = true): Promise<void> {
    this.loading.set(true);
    try {
      const [usersList, dash, serverMatrix] = await Promise.all([
        this.api.getUsers(),
        this.api.getDashboardData(forceRefresh),
        this.api.getRoleMatrix().catch(() => null),
      ]);
      this.users.set(usersList);
      this.demandes.set(dash.demandes);
      if (serverMatrix) {
        this.accessMatrix.set(serverMatrix);
        if (this.isBrowser) {
          localStorage.setItem('raffia_access_matrix', JSON.stringify(serverMatrix));
        }
      }
      if (this.matrixUserId()) {
        this.selectMatrixUser(this.matrixUserId());
      } else if (usersList.length > 0) {
        this.selectMatrixUser(usersList[0].id);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur chargement admin.';
      this.toast.error('Erreur Administration', msg);
    } finally {
      this.loading.set(false);
    }
  }

  openCreateUserModal(): void {
    this.editingUser.set(null);
    this.showPassword.set(false);
    this.userForm.reset({
      nomComplet: '',
      email: '',
      role: 'CHARGE_ETUDES',
      actif: true,
      password: '',
    });
    this.userModalOpen.set(true);
  }

  openEditUserModal(u: User): void {
    this.editingUser.set(u);
    this.showPassword.set(false);
    this.userForm.reset({
      nomComplet: u.nomComplet,
      email: u.email,
      role: u.role,
      actif: u.actif !== false,
      password: '',
    });
    this.userModalOpen.set(true);
  }

  closeUserModal(): void {
    this.userModalOpen.set(false);
    this.editingUser.set(null);
  }

  openUserPermissionsModal(u: User): void {
    this.targetingUser.set(u);
    const current = getEffectivePermissions(u, this.accessMatrix());
    this.selectedUserPerms.set([...current]);
    this.permsModalOpen.set(true);
  }

  closeUserPermissionsModal(): void {
    this.permsModalOpen.set(false);
    this.targetingUser.set(null);
    this.selectedUserPerms.set([]);
  }

  isUserPermChecked(permKey: SystemPermission): boolean {
    return this.selectedUserPerms().includes(permKey);
  }

  toggleUserPerm(permKey: SystemPermission, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedUserPerms.update((list) => {
      if (checked && !list.includes(permKey)) {
        return [...list, permKey];
      }
      if (!checked && list.includes(permKey)) {
        return list.filter((p) => p !== permKey);
      }
      return list;
    });
  }

  async onSaveUserPermissions(): Promise<void> {
    const u = this.targetingUser();
    if (!u) return;

    this.savingUserPerms.set(true);
    try {
      await this.api.updateUserPermissions({
        userId: u.id,
        permissions: this.selectedUserPerms(),
      });
      this.toast.success('Droits mis à jour', `Permissions enregistrées pour ${u.nomComplet}.`);
      this.closeUserPermissionsModal();
      const updated = await this.api.getUsers();
      this.users.set(updated);
      if (u.id === this.auth.user()?.id) {
        await this.auth.refreshSession();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur enregistrement droits.';
      this.toast.error('Erreur', msg);
    } finally {
      this.savingUserPerms.set(false);
    }
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  async onSaveUser(): Promise<void> {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      this.toast.warning('Champs invalides', 'Vérifiez le nom, l’e-mail et le rôle.');
      return;
    }

    const raw = this.userForm.getRawValue();
    const editing = this.editingUser();

    if (!editing && (!raw.password || raw.password.length < 6)) {
      this.toast.warning('Mot de passe requis', '6 caractères min. pour un nouveau compte.');
      return;
    }

    this.savingUser.set(true);
    try {
      if (editing) {
        await this.api.updateUser({
          id: editing.id,
          email: raw.email.trim(),
          nomComplet: raw.nomComplet.trim(),
          role: raw.role,
          actif: raw.actif,
          password: raw.password || undefined,
        });
        this.toast.success('Utilisateur modifié', `${raw.nomComplet.trim()} mis à jour.`);
      } else {
        await this.api.createUser({
          nomComplet: raw.nomComplet.trim(),
          email: raw.email.trim(),
          role: raw.role,
          password: raw.password,
        });
        this.toast.success('Utilisateur créé', `${raw.nomComplet.trim()} (${ROLE_LABELS[raw.role]}).`);
      }
      this.closeUserModal();
      const updated = await this.api.getUsers();
      this.users.set(updated);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur sauvegarde utilisateur.';
      this.toast.error('Erreur', msg);
    } finally {
      this.savingUser.set(false);
    }
  }

  async onDeleteUser(u: User): Promise<void> {
    if (u.id === this.auth.user()?.id) {
      this.toast.warning('Action interdite', 'Vous ne pouvez pas supprimer votre propre compte.');
      return;
    }

    const accepted = await this.confirm.open({
      title: 'Supprimer cet utilisateur ?',
      message: `Le compte de "${u.nomComplet}" (${u.email}) sera définitivement supprimé.`,
      confirmLabel: 'Supprimer',
      cancelLabel: 'Annuler',
      variant: 'danger',
    });
    if (!accepted) return;

    this.busyId.set(u.id);
    try {
      await this.api.deleteUser(u.id);
      this.toast.success('Utilisateur supprimé', u.email);
      const updated = await this.api.getUsers();
      this.users.set(updated);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Suppression impossible.';
      this.toast.error('Erreur', msg);
    } finally {
      this.busyId.set(null);
    }
  }

  openEditDemandeModal(d: Demande): void {
    this.editingDemande.set(d);
    const validType: TypeProduit =
      d.typeProduit === 'Sac en panneaux' ? 'Sac en panneaux' : 'Sac en 1 seul';
    const validSupport = SUPPORT_OPTIONS.includes(d.support as SupportType)
      ? (d.support as SupportType)
      : 'Carton';

    this.demandeForm.reset({
      codeSylob: d.codeSylob,
      client: d.client,
      collection: d.collection,
      reference: d.reference,
      demandeur: d.demandeur,
      typeProduit: validType,
      quantite: d.quantite || 1,
      support: validSupport,
      optBroderie: d.optBroderie,
      optPlacementLogo: d.optPlacementLogo,
      optBontex: d.optBontex,
      statutGlobal: d.statutGlobal,
      precision: d.precision,
    });
    this.demandeModalOpen.set(true);
  }

  closeDemandeModal(): void {
    this.demandeModalOpen.set(false);
    this.editingDemande.set(null);
  }

  async onSaveDemande(): Promise<void> {
    const editing = this.editingDemande();
    if (!editing) return;
    if (this.demandeForm.invalid) {
      this.demandeForm.markAllAsTouched();
      return;
    }

    this.savingDemande.set(true);
    try {
      const raw = this.demandeForm.getRawValue();
      await this.api.updateDemande({
        idDemande: editing.idDemande,
        codeSylob: raw.codeSylob.trim(),
        client: raw.client.trim(),
        collection: raw.collection.trim(),
        reference: raw.reference.trim(),
        demandeur: raw.demandeur.trim(),
        typeProduit: raw.typeProduit,
        quantite: Number(raw.quantite),
        support: raw.support,
        optBroderie: raw.optBroderie,
        optPlacementLogo: raw.optPlacementLogo,
        optBontex: raw.optBontex,
        statutGlobal: raw.statutGlobal.trim(),
        precision: raw.precision.trim(),
      });
      this.toast.success('Demande modifiée', this.previewDossierCode());
      this.closeDemandeModal();
      await this.loadAll(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Modification impossible.';
      this.toast.error('Erreur', msg);
    } finally {
      this.savingDemande.set(false);
    }
  }

  async onDeleteDemande(d: Demande): Promise<void> {
    const accepted = await this.confirm.open({
      title: 'Supprimer définitivement cette demande ?',
      message: `Le dossier ${d.dossierCode || d.idDemande} sera entièrement supprimé.`,
      confirmLabel: 'Supprimer',
      cancelLabel: 'Annuler',
      variant: 'danger',
    });
    if (!accepted) return;

    this.busyId.set(d.idDemande);
    try {
      await this.api.deleteDemande(d.idDemande);
      this.toast.success('Demande supprimée', d.dossierCode || d.idDemande);
      await this.loadAll(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Suppression impossible.';
      this.toast.error('Erreur', msg);
    } finally {
      this.busyId.set(null);
    }
  }

  async onUnlock(demande: Demande): Promise<void> {
    const accepted = await this.confirm.open({
      title: 'Déverrouiller ce dossier J+5 ?',
      message: `Le dossier ${demande.dossierCode || demande.idDemande} redeviendra modifiable.`,
      confirmLabel: 'Déverrouiller',
      cancelLabel: 'Annuler',
      variant: 'danger',
    });
    if (!accepted) return;

    this.busyId.set(demande.idDemande);
    try {
      await this.api.unlockDemande(demande.idDemande);
      this.toast.success('Dossier déverrouillé', demande.dossierCode || demande.idDemande);
      await this.loadAll(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Déverrouillage impossible.';
      this.toast.error('Erreur', msg);
    } finally {
      this.busyId.set(null);
    }
  }

  getRoleLabel(role: UserRole): string {
    return ROLE_LABELS[role] ?? role;
  }

  formatDate(val?: string): string {
    return val ? formatDateFr(val) : '—';
  }
}