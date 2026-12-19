import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { Store } from './store';

/** Adds the session token, ends the session on 401 and flags server or network failures. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(Store);
  const router = inject(Router);
  const token = store.session()?.token;
  const authorized = token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;

  return next(authorized).pipe(
    tap({
      next: () => store.offline.set(false),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401 && token) {
          store.signOut();
          void router.navigate(['/login']);
        } else if (error.status === 0 || error.status >= 500) {
          store.offline.set(true);
        }
      },
    }),
  );
};
