import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { ImageCropperDialogComponent } from '@shared/components/dialog/image-cropper-dialog/image-cropper-dialog.component';
import { InputFileComponent } from '@shared/components/inputs/input-file/input-file.component';
import { MAX_CONCURRENT_UPLOADS } from '@shared/helpers/champion-config';
import { DIALOG_CONFIG, DIALOG_TEMPLATE } from '@shared/helpers/dialog-config';
import { CarouselModule } from 'primeng/carousel';
import { DialogService } from 'primeng/dynamicdialog';
import { ImageModule } from 'primeng/image';

@Component({
  selector: 'app-champion-sponsors-input',
  standalone: true,
  imports: [CarouselModule, ImageModule, InputFileComponent],
  templateUrl: './champion-sponsors-input.component.html',
  styleUrl: './champion-sponsors-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChampionSponsorsInputComponent {
  private dialogService = inject(DialogService);

  public sponsors = signal<string[]>([]);
  public sponsorsChange = output<string[]>();

  protected isSponsors = computed(() => this.sponsors().length);

  protected isAddSponsors = computed(
    () => this.sponsors().length < MAX_CONCURRENT_UPLOADS,
  );

  protected showImageCropperDialog(file: Event) {
    this.dialogService
      .open(ImageCropperDialogComponent, {
        data: {
          file,
        },
        ...DIALOG_CONFIG,
        ...DIALOG_TEMPLATE.LARGE_DEFAULT,
      })
      .onClose.subscribe((res) => {
        if (res) {
          this.addSponsor(res);
        }
      });
  }

  protected removeSponsor(index: number): void {
    this.sponsors.update((sponsors) =>
      sponsors.filter((_, sponsorIndex) => sponsorIndex !== index),
    );
    this.onSponsorsChange();
  }

  private addSponsor(base64: string): void {
    this.sponsors.update((sponsors) => [base64, ...sponsors]);
    this.onSponsorsChange();
  }

  private onSponsorsChange() {
    this.sponsorsChange.emit(this.sponsors());
  }
}
