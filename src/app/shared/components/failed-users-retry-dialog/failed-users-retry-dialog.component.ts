import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';

export interface FailedUserDialogItem {
  id: string;
  name: string;
  errorMessage: string;
}

interface FailedUsersRetryDialogData {
  users: FailedUserDialogItem[];
}

@Component({
  selector: 'app-failed-users-retry-dialog',
  standalone: true,
  imports: [ButtonModule],
  templateUrl: './failed-users-retry-dialog.component.html',
  styleUrl: './failed-users-retry-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FailedUsersRetryDialogComponent {
  private readonly dialogRef = inject(DynamicDialogRef);
  private readonly dialogConfig = inject(DynamicDialogConfig);

  protected readonly users: FailedUserDialogItem[] =
    (this.dialogConfig.data as FailedUsersRetryDialogData | undefined)?.users ??
    [];

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  protected confirm(): void {
    this.dialogRef.close(true);
  }
}
