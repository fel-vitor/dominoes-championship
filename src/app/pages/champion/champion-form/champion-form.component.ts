import { NgClass } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  ReactiveFormsModule,
  type UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { ChampionInterface } from '@core/interfaces/champion';
import { FileInterface } from '@core/interfaces/file';
import type { UserInterface } from '@core/interfaces/user';
import { ChampionStorageService } from '@core/services/champion-storage.service';
import { UploadService } from '@core/services/upload.service';
import { UserStorageService } from '@core/services/user-storage.service';
import { InputTextComponent } from '@shared/components/inputs/input-text/input-text.component';
import { MainHeaderComponent } from '@shared/components/main-header/main-header.component';
import { ProfileImageComponent } from '@shared/components/profile-image/profile-image.component';
import { BaseFormDirective } from '@shared/directives/base-form.directive';
import {
  EIGHTH_PHASE_TABLES_QUANT,
  FIFTH_PHASE_TABLES_QUANT,
  FIRST_PHASE_TABLES_QUANT,
  FOURTH_PHASE_TABLES_QUANT,
  MAX_CONCURRENT_UPLOADS,
  NINTH_PHASE_TABLES_QUANT,
  PLAYERS_MAX,
  SECOND_PHASE_TABLES_QUANT,
  SEVENTH_PHASE_TABLES_QUANT,
  SIXTH_PHASE_TABLES_QUANT,
  THIRD_PHASE_TABLES_QUANT,
} from '@shared/helpers/champion-config';
import { createEmptyArrays } from '@shared/utils/functions';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { CheckboxModule } from 'primeng/checkbox';
import { ChipModule } from 'primeng/chip';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { finalize, from, map, mergeMap, take, toArray } from 'rxjs';
import { ChampionSponsorsInputComponent } from '../champion-sponsors-input/champion-sponsors-input.component';

@Component({
  selector: 'app-champion-form',
  standalone: true,
  imports: [
    MainHeaderComponent,
    ReactiveFormsModule,
    InputTextComponent,
    ButtonModule,
    CheckboxModule,
    MultiSelectModule,
    ProfileImageComponent,
    InputTextModule,
    CardModule,
    NgClass,
    ChipModule,
    RouterLink,
    ChampionSponsorsInputComponent,
  ],
  styles: `
    :host {
      &.ng-invalid.ng-touched.ng-dirty input {
        border-color: red !important;
      }
    }
  `,
  templateUrl: './champion-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChampionFormComponent extends BaseFormDirective {
  private build = inject(FormBuilder);
  private userStorageService = inject(UserStorageService);
  private championStorageService = inject(ChampionStorageService);
  private router = inject(Router);
  private readonly uploadService = inject(UploadService);

  override model: UntypedFormGroup = this.getModel();
  protected loading = signal(false);
  protected sponsorsList = signal<string[]>([]);
  protected userList = toSignal(this.userStorageService.get());

  protected readonly PLAYERS_MAX = PLAYERS_MAX;
  protected readonly MAX_CONCURRENT_UPLOADS = MAX_CONCURRENT_UPLOADS;

  private getModel() {
    return this.build.group({
      uuid: [''],
      title: ['', Validators.required],
      description: [''],
      players: ['', [Validators.required]],
      tournamentPhase: ['FIRST_PHASE'],
      stage: [0],
      sponsors: this.build.control<FileInterface[]>([]),
    });
  }

  protected get playersValues(): UserInterface[] {
    // biome-ignore lint/complexity/useLiteralKeys: <explanation>
    return this.controls['players'].value;
  }

  protected get controls() {
    return this.model.controls;
  }

  protected setSponsors(sponsors: string[]) {
    this.sponsorsList.set(sponsors);
  }

  override submit(): void {
    this.model.markAllAsTouched();

    if (this.model.invalid || this.loading()) {
      return;
    }

    if (this.sponsorsList().length) {
      this.saveChampionWithSponsors();
      return;
    }

    this.saveChampion();
  }

  private saveChampionWithSponsors(): void {
    const sponsors = this.sponsorsList();

    if (!sponsors.length) {
      this.saveChampion();
      return;
    }

    this.loading.set(true);

    from(sponsors)
      .pipe(
        mergeMap(
          (base64) => this.uploadSponsor(base64),
          MAX_CONCURRENT_UPLOADS,
        ),
        toArray(),
        take(1),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (uploadedSponsors) => {
          this.model.patchValue({
            sponsors: uploadedSponsors,
          });

          this.saveChampion();
        },
        error: () => {
          this.showToast({
            severity: 'error',
            summary: 'Erro',
            detail: 'Não foi possível salvar as imagens dos patrocinadores.',
          });
        },
      });
  }

  private uploadSponsor(base64: string) {
    return this.uploadService.upload(base64).pipe(
      take(1),
      map(
        (response): FileInterface => ({
          url: response.secure_url,
          id: response.public_id,
        }),
      ),
    );
  }

  private saveChampion() {
    this.championStorageService.post(this.prepareData());
    this.showToast({
      severity: 'success',
      summary: 'Cadastro',
      detail: 'Campeonato cadastrado com sucesso',
    });
    this.router.navigate(['/champion']);
  }

  private prepareData() {
    const dto: ChampionInterface = this.model.getRawValue();

    dto.players.map((player) => {
      player.status = 'CLASSIFIED';
      return player;
    });

    dto.stages = {
      firstPhase: {
        status: 'START',
        tables: [...createEmptyArrays(FIRST_PHASE_TABLES_QUANT)],
      },
      secondPhase: {
        status: 'START',
        tables: [...createEmptyArrays(SECOND_PHASE_TABLES_QUANT)],
      },
      thirdPhase: {
        status: 'START',
        tables: [...createEmptyArrays(THIRD_PHASE_TABLES_QUANT)],
      },
      fourthPhase: {
        status: 'START',
        tables: [...createEmptyArrays(FOURTH_PHASE_TABLES_QUANT)],
      },
      fifthPhase: {
        status: 'START',
        tables: [...createEmptyArrays(FIFTH_PHASE_TABLES_QUANT)],
      },
      sixthPhase: {
        status: 'START',
        tables: [...createEmptyArrays(SIXTH_PHASE_TABLES_QUANT)],
      },
      seventhPhase: {
        status: 'START',
        tables: [...createEmptyArrays(SEVENTH_PHASE_TABLES_QUANT)],
      },
      eighthPhase: {
        status: 'START',
        tables: [...createEmptyArrays(EIGHTH_PHASE_TABLES_QUANT)],
      },
      ninthPhase: {
        status: 'START',
        tables: [...createEmptyArrays(NINTH_PHASE_TABLES_QUANT)],
      },
    };

    return dto;
  }
}
