import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  type UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { FileInterface } from '@core/interfaces/file';
import type { UserInterface } from '@core/interfaces/user';
import { UploadService } from '@core/services/upload.service';
import { UserStorageService } from '@core/services/user-storage.service';
import { ImageCropperDialogComponent } from '@shared/components/dialog/image-cropper-dialog/image-cropper-dialog.component';
import {
  FailedUserDialogItem,
  FailedUsersRetryDialogComponent,
} from '@shared/components/failed-users-retry-dialog/failed-users-retry-dialog.component';
import { InputFileComponent } from '@shared/components/inputs/input-file/input-file.component';
import { InputTextComponent } from '@shared/components/inputs/input-text/input-text.component';
import { MainHeaderComponent } from '@shared/components/main-header/main-header.component';
import { BaseFormDirective } from '@shared/directives/base-form.directive';
import { DIALOG_CONFIG, DIALOG_TEMPLATE } from '@shared/helpers/dialog-config';
import { ButtonModule } from 'primeng/button';
import { DialogService } from 'primeng/dynamicdialog';
import { ProgressBarModule } from 'primeng/progressbar';
import { TagModule } from 'primeng/tag';
import {
  catchError,
  defer,
  from,
  isObservable,
  map,
  mergeMap,
  type Observable,
  of,
  switchMap,
  take,
  toArray,
} from 'rxjs';

type UserBatchStatus = 'pending' | 'processing' | 'success' | 'error';

interface UserBatchRow {
  id: string;
  form: UntypedFormGroup;
  status: UserBatchStatus;
  errorMessage?: string;
}

interface UserPayload {
  uuid: string;
  name: string;
  surname: string;
  image: FileInterface | string | null;
}

interface UserAttemptResult {
  rowId: string;
  success: boolean;
  errorMessage?: string;
}

type BatchExecutionType = 'initial' | 'retry';

@Component({
  selector: 'app-users-form',
  standalone: true,
  imports: [
    MainHeaderComponent,
    InputTextComponent,
    InputFileComponent,
    ReactiveFormsModule,
    ButtonModule,
    ProgressBarModule,
    TagModule,
    RouterLink,
  ],
  templateUrl: './users-form.component.html',
  styleUrl: './users-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersFormComponent extends BaseFormDirective implements OnInit {
  private static readonly MAX_CONCURRENT_REQUESTS = 3;

  private readonly formBuilder = inject(FormBuilder);
  private readonly dialogService = inject(DialogService);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly uploadService = inject(UploadService);
  private readonly userStorageService = inject(UserStorageService);

  protected readonly titlePage = 'Cadastro de usuários em massa';

  protected readonly rows = signal<UserBatchRow[]>([]);
  protected readonly batchStarted = signal(false);
  protected readonly batchProcessing = signal(false);

  protected readonly totalUsers = computed(() => this.rows().length);

  protected readonly successCount = computed(
    () => this.rows().filter((row) => row.status === 'success').length,
  );

  protected readonly failedRows = computed(() =>
    this.rows().filter((row) => row.status === 'error'),
  );

  protected readonly failedCount = computed(() => this.failedRows().length);

  protected readonly pendingCount = computed(
    () => this.rows().filter((row) => row.status === 'pending').length,
  );

  protected readonly processedCount = computed(
    () => this.successCount() + this.failedCount(),
  );

  protected readonly progress = computed(() => {
    const total = this.totalUsers();

    if (!total) {
      return 0;
    }

    return Math.round((this.processedCount() / total) * 100);
  });

  protected readonly remainingPercentage = computed(
    () => 100 - this.progress(),
  );

  protected readonly hasProcessing = computed(
    () =>
      this.batchProcessing() ||
      this.rows().some((row) => row.status === 'processing'),
  );

  override model: UntypedFormGroup = this.formBuilder.group({
    users: this.formBuilder.array([]),
  });

  ngOnInit(): void {
    this.addUser();
  }

  protected addUser(): void {
    if (this.hasProcessing()) {
      return;
    }

    const form = this.createUserForm();
    const row: UserBatchRow = {
      id: this.createRowId(),
      form,
      status: 'pending',
    };

    this.usersFormArray.push(form);
    this.rows.update((rows) => [...rows, row]);
  }

  protected removeUser(rowId: string): void {
    if (this.hasProcessing() || this.rows().length === 1) {
      return;
    }

    const index = this.rows().findIndex((row) => row.id === rowId);

    if (index < 0) {
      return;
    }

    this.usersFormArray.removeAt(index);
    this.rows.update((rows) => rows.filter((row) => row.id !== rowId));
  }

  protected resetImage(row: UserBatchRow): void {
    row.form.get('image')?.patchValue(null);
    this.changeDetectorRef.markForCheck();
  }

  protected getImageSrc(row: UserBatchRow): string {
    const image = row.form.get('image')?.value;

    if (!image) {
      return '';
    }

    if (typeof image === 'string') {
      return image;
    }

    return image.url ?? '';
  }

  protected showImageCropperDialog(file: Event, row: UserBatchRow): void {
    this.dialogService
      .open(ImageCropperDialogComponent, {
        ...DIALOG_CONFIG,
        ...DIALOG_TEMPLATE.LARGE_DEFAULT,
        data: {
          title: 'Ajustar imagem',
          description: 'Selecione a área da imagem que deseja utilizar.',
          file,
        },
      })
      .onClose.pipe(take(1))
      .subscribe((image: string | undefined) => {
        if (!image) {
          return;
        }

        row.form.get('image')?.patchValue(image);
        this.changeDetectorRef.markForCheck();
      });
  }

  override submit(): void {
    if (this.hasProcessing()) {
      return;
    }

    this.model.markAllAsTouched();

    if (this.model.invalid) {
      this.showToast({
        severity: 'warn',
        summary: 'Formulário inválido',
        detail: 'Preencha os campos obrigatórios antes de continuar.',
      });

      return;
    }

    const pendingRows = this.rows().filter((row) => row.status === 'pending');

    if (!pendingRows.length) {
      this.showToast({
        severity: 'info',
        summary: 'Nenhum usuário pendente',
        detail: 'Adicione um novo usuário ou utilize as opções de reenvio.',
      });

      return;
    }

    this.runBatch(pendingRows, 'initial');
  }

  protected retryUser(row: UserBatchRow): void {
    if (this.hasProcessing()) {
      return;
    }

    row.form.markAllAsTouched();

    if (row.form.invalid) {
      this.showToast({
        severity: 'warn',
        summary: 'Usuário inválido',
        detail: 'Preencha os campos obrigatórios antes de reenviar.',
      });

      return;
    }

    this.batchStarted.set(true);
    this.prepareRowsForExecution([row]);

    this.processUser$(row)
      .pipe(take(1))
      .subscribe((result) => {
        if (result.success) {
          this.showToast({
            severity: 'success',
            summary: 'Usuário reenviado',
            detail: 'O usuário foi cadastrado com sucesso.',
          });

          return;
        }

        this.showToast({
          severity: 'error',
          summary: 'Falha no reenvio',
          detail:
            result.errorMessage ?? 'Não foi possível cadastrar o usuário.',
        });
      });
  }

  protected openRetryFailedUsersDialog(): void {
    if (this.hasProcessing()) {
      return;
    }

    const failedRows = this.failedRows();

    if (!failedRows.length) {
      return;
    }

    const invalidRows = failedRows.filter((row) => row.form.invalid);

    if (invalidRows.length) {
      invalidRows.forEach((row) => row.form.markAllAsTouched());

      this.showToast({
        severity: 'warn',
        summary: 'Usuários inválidos',
        detail: 'Corrija os campos obrigatórios antes de realizar o reenvio.',
      });

      return;
    }

    const users: FailedUserDialogItem[] = failedRows.map((row) => ({
      id: row.id,
      name: this.getUserDisplayName(row),
      errorMessage:
        row.errorMessage ?? 'Erro não identificado durante o cadastro.',
    }));

    this.dialogService
      .open(FailedUsersRetryDialogComponent, {
        ...DIALOG_CONFIG,
        ...DIALOG_TEMPLATE.LARGE_DEFAULT,
        header: 'Reenviar usuários com falha',
        data: {
          users,
        },
      })
      .onClose.pipe(take(1))
      .subscribe((confirmed: boolean | undefined) => {
        if (confirmed) {
          this.runBatch(failedRows, 'retry');
        }
      });
  }

  protected getStatusLabel(status: UserBatchStatus): string {
    const labels: Record<UserBatchStatus, string> = {
      pending: 'Pendente',
      processing: 'Enviando',
      success: 'Cadastrado',
      error: 'Falhou',
    };

    return labels[status];
  }

  protected getStatusSeverity(
    status: UserBatchStatus,
  ): 'secondary' | 'info' | 'success' | 'danger' {
    const severities: Record<
      UserBatchStatus,
      'secondary' | 'info' | 'success' | 'danger'
    > = {
      pending: 'secondary',
      processing: 'info',
      success: 'success',
      error: 'danger',
    };

    return severities[status];
  }

  protected getUserDisplayName(row: UserBatchRow): string {
    const name = row.form.get('name')?.value?.trim() ?? '';
    const surname = row.form.get('surname')?.value?.trim() ?? '';
    const fullName = `${name} ${surname}`.trim();

    return fullName || 'Usuário sem nome';
  }

  private get usersFormArray(): FormArray<UntypedFormGroup> {
    return this.model.get('users') as FormArray<UntypedFormGroup>;
  }

  private createUserForm(): UntypedFormGroup {
    return this.formBuilder.group({
      uuid: [''],
      name: ['', Validators.required],
      surname: [''],
      image: [null],
    });
  }

  private runBatch(
    rows: UserBatchRow[],
    executionType: BatchExecutionType,
  ): void {
    if (!rows.length || this.hasProcessing()) {
      return;
    }

    this.batchStarted.set(true);
    this.batchProcessing.set(true);
    this.prepareRowsForExecution(rows);

    from(rows)
      .pipe(
        mergeMap(
          (row) => this.processUser$(row),
          UsersFormComponent.MAX_CONCURRENT_REQUESTS,
        ),
        toArray(),
      )
      .subscribe({
        next: (results) => {
          this.showBatchResult(results, executionType);
        },
        error: () => {
          /*
           * Este erro só deve ocorrer em uma falha estrutural do fluxo.
           * Erros individuais são tratados dentro de processUser$.
           */
          this.showToast({
            severity: 'error',
            summary: 'Erro no processamento',
            detail: 'Não foi possível concluir o processamento dos usuários.',
          });
        },
        complete: () => {
          this.batchProcessing.set(false);
        },
      });
  }

  private processUser$(row: UserBatchRow): Observable<UserAttemptResult> {
    this.updateRow(row.id, {
      status: 'processing',
      errorMessage: undefined,
    });

    return this.preparePayload$(row).pipe(
      switchMap((payload) => this.createUserRequest$(payload)),
      map(
        (): UserAttemptResult => ({
          rowId: row.id,
          success: true,
        }),
      ),
      catchError((error: unknown) =>
        of<UserAttemptResult>({
          rowId: row.id,
          success: false,
          errorMessage: this.getErrorMessage(error),
        }),
      ),
      map((result) => {
        this.updateRow(row.id, {
          status: result.success ? 'success' : 'error',
          errorMessage: result.errorMessage,
        });

        return result;
      }),
    );
  }

  private preparePayload$(row: UserBatchRow): Observable<UserPayload> {
    const payload = row.form.getRawValue() as UserPayload;

    if (!this.shouldUploadImage(payload.image)) {
      return of(payload);
    }

    return this.uploadService.upload(payload.image).pipe(
      take(1),
      map((response) => {
        const image: FileInterface = {
          url: response.secure_url,
          id: response.public_id,
        };

        /*
         * Mantém a imagem enviada no formulário.
         * Se o cadastro falhar, o reenvio não fará outro upload.
         */
        row.form.get('image')?.patchValue(image, {
          emitEvent: false,
        });

        return {
          ...payload,
          image,
        };
      }),
    );
  }

  private createUserRequest$(payload: UserPayload): Observable<unknown> {
    return defer(() => {
      const userPayload: UserInterface = {
        ...payload,
        image:
          typeof payload.image === 'object' && payload.image !== null
            ? payload.image
            : undefined,
      };

      const request = this.userStorageService.post(userPayload) as unknown;

      if (isObservable(request)) {
        return request;
      }

      if (this.isPromiseLike(request)) {
        return from(request);
      }

      return of(request);
    });
  }

  private prepareRowsForExecution(rows: UserBatchRow[]): void {
    const rowIds = new Set(rows.map((row) => row.id));

    this.rows.update((currentRows) =>
      currentRows.map((row) =>
        rowIds.has(row.id)
          ? {
              ...row,
              status: 'pending',
              errorMessage: undefined,
            }
          : row,
      ),
    );
  }

  private updateRow(
    rowId: string,
    changes: Partial<Pick<UserBatchRow, 'status' | 'errorMessage'>>,
  ): void {
    this.rows.update((rows) =>
      rows.map((row) =>
        row.id === rowId
          ? {
              ...row,
              ...changes,
            }
          : row,
      ),
    );
  }

  private showBatchResult(
    results: UserAttemptResult[],
    executionType: BatchExecutionType,
  ): void {
    const successCount = results.filter((result) => result.success).length;
    const failureCount = results.length - successCount;

    if (!failureCount) {
      this.showToast({
        severity: 'success',
        summary:
          executionType === 'retry'
            ? 'Reenvio concluído'
            : 'Cadastro concluído',
        detail:
          executionType === 'retry'
            ? 'Todos os usuários foram reenviados com sucesso.'
            : 'Todos os usuários foram cadastrados com sucesso.',
      });

      return;
    }

    this.showToast({
      severity: 'warn',
      summary: 'Processamento concluído',
      detail: `${successCount} usuário(s) cadastrado(s) e ${failureCount} usuário(s) com falha.`,
    });
  }

  private shouldUploadImage(image: UserPayload['image']): image is string {
    return typeof image === 'string' && image.startsWith('data:image/');
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    const requestError = error as {
      message?: string;
      error?: {
        message?: string;
        detail?: string;
      };
    };

    return (
      requestError?.error?.detail ??
      requestError?.error?.message ??
      requestError?.message ??
      'Não foi possível cadastrar o usuário.'
    );
  }

  private isPromiseLike(value: unknown): value is PromiseLike<unknown> {
    return (
      typeof value === 'object' &&
      value !== null &&
      'then' in value &&
      typeof (value as PromiseLike<unknown>).then === 'function'
    );
  }

  private createRowId(): string {
    if (globalThis.crypto?.randomUUID) {
      return globalThis.crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
