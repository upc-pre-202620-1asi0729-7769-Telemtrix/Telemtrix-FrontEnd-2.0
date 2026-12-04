import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';

import { LanguageService } from './core/services/language.service';

/**
 * Root component. It only hosts the router outlet.
 * The default language ('es') and the fallback are set in app.config.ts; LanguageService restores the
 * language the user picked last time (localStorage "motus.lang") as soon as it is created here.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  constructor() {
    inject(TranslateService).addLangs(['es', 'en']);
    inject(LanguageService);
  }
}
