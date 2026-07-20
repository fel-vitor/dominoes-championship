import type { Routes } from '@angular/router';
import { UserFormComponent } from './user-form/user-form.component';
import { UserListComponent } from './user-list/user-list.component';
import { UsersFormComponent } from './users-form/users-form.component';

export const USER_ROUTES: Routes = [
  {
    path: '',
    component: UserListComponent,
  },
  {
    path: 'new',
    component: UserFormComponent,
  },
  {
    path: 'bulk',
    component: UsersFormComponent,
  },
  {
    path: 'edit/:uuid',
    component: UserFormComponent,
  },
];
