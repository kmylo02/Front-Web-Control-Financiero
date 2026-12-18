import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { Category } from '../../core/models';
import { DialogService } from '../../core/services/dialog.service';
import { CategoriesComponent } from './categories.component';

const url = `${environment.apiUrl}/categories`;
const cat = (name: string, over: Partial<Category> = {}): Category => ({
  _id: name,
  name,
  type: 'expense',
  icon: 'x',
  color: '#12A06A',
  isDefault: false,
  isActive: true,
  usageCount: 0,
  ...over,
});

describe('CategoriesComponent', () => {
  let fixture: ComponentFixture<CategoriesComponent>;
  let el: HTMLElement;
  let ctrl: HttpTestingController;
  let dialog: DialogService;

  function create(list: Category[]): void {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(CategoriesComponent);
    el = fixture.nativeElement;
    ctrl = TestBed.inject(HttpTestingController);
    dialog = TestBed.inject(DialogService);
    fixture.detectChanges();
    ctrl.expectOne(r => r.url === url && r.method === 'GET').flush(list);
    fixture.detectChanges();
  }

  const names = () => Array.from(el.querySelectorAll('.item__name')).map(n => n.textContent!.trim());
  const click = (selector: string, index = 0) => {
    el.querySelectorAll<HTMLElement>(selector)[index].click();
    fixture.detectChanges();
  };
  const typeName = (value: string) => {
    const input = document.querySelector<HTMLInputElement>('#ct-n')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submit = () => {
    document.querySelector<HTMLButtonElement>('form button[type="submit"]')!.click();
    fixture.detectChanges();
  };

  afterEach(() => {
    document.querySelectorAll('cf-dialog').forEach(d => d.remove());
  });

  const base = [
    cat('Salud', { isDefault: true, usageCount: 14 }),
    cat('Mascotas', { usageCount: 6 }),
    cat('Gimnasio antiguo', { isActive: false, usageCount: 9 }),
  ];

  it('lista las activas con su conteo y la pestaña Inactivas solo las inactivas', () => {
    create(base);
    expect(names()).toEqual(['Mascotas', 'Salud']);
    expect(el.textContent).toContain('14 movimientos');
    expect(el.textContent).toContain('Activas');
    click('[role="tab"]', 1);
    expect(names()).toEqual(['Gimnasio antiguo']);
    expect(el.querySelector('.note')!.textContent).toContain('conservan su historial');
  });

  it('las categorías base muestran candado y solo se pueden inactivar (sin botón Editar)', () => {
    create(base);
    const rows = Array.from(el.querySelectorAll('.item'));
    const salud = rows.find(r => r.textContent!.includes('Salud'))!;
    expect(salud.textContent).toContain('Base');
    expect(salud.querySelector('[aria-label="Editar Salud"]')).toBeNull();
    expect(salud.querySelector('[aria-label="Inactivar Salud"]')).not.toBeNull();
    expect(rows.find(r => r.textContent!.includes('Mascotas'))!.querySelector('[aria-label="Editar Mascotas"]')).not.toBeNull();
  });

  it('filtra por tipo y por búsqueda', () => {
    create([cat('Mascotas'), cat('Salario', { type: 'income' })]);
    click('.cf-chip', 2); // Ingresos
    expect(names()).toEqual(['Salario']);
    click('.cf-chip', 0);
    const q = el.querySelector<HTMLInputElement>('#ct-q')!;
    q.value = 'masc';
    q.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(names()).toEqual(['Mascotas']);
  });

  it('inactivar pide confirmación ámbar con el conteo y, al confirmar, hace PATCH /status', async () => {
    create(base);
    const confirm = spyOn(dialog, 'confirm').and.resolveTo(true);
    spyOn(dialog, 'success').and.resolveTo();
    click('[aria-label="Inactivar Mascotas"]');
    await fixture.whenStable();
    const options = confirm.calls.mostRecent().args[0] as { title: string; tone: string; detail: { value: string } };
    expect(options.title).toBe('¿Inactivar «Mascotas»?');
    expect(options.tone).toBe('warning');
    expect(options.detail.value).toBe('6 movimientos');
    const req = ctrl.expectOne(`${url}/Mascotas/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ isActive: false });
    req.flush(cat('Mascotas', { isActive: false }));
    ctrl.expectOne(r => r.url === url && r.method === 'GET').flush(base);
  });

  it('si se cancela la confirmación no se llama al servidor', async () => {
    create(base);
    spyOn(dialog, 'confirm').and.resolveTo(false);
    click('[aria-label="Inactivar Mascotas"]');
    await fixture.whenStable();
    ctrl.expectNone(`${url}/Mascotas/status`);
  });

  it('Reactivar no pide confirmación', () => {
    create(base);
    spyOn(dialog, 'success').and.resolveTo();
    click('[role="tab"]', 1);
    click('[aria-label="Reactivar Gimnasio antiguo"]');
    const req = ctrl.expectOne(`${url}/Gimnasio antiguo/status`);
    expect(req.request.body).toEqual({ isActive: true });
    req.flush(cat('Gimnasio antiguo'));
    ctrl.expectOne(r => r.url === url && r.method === 'GET').flush(base);
  });

  it('crear: valida nombre vacío y repetido (incluye inactivas) antes de enviar', () => {
    create(base);
    click('.head .cf-btn');
    submit();
    expect(document.body.textContent).toContain('Escribe un nombre.');
    typeName('gimnasio ANTIGUO');
    submit();
    expect(document.body.textContent).toContain('Ya existe una categoría con ese nombre');
    ctrl.expectNone(r => r.method === 'POST');
  });

  it('crear: envía nombre, tipo y color y recarga la lista', () => {
    create(base);
    spyOn(dialog, 'success').and.resolveTo();
    click('.head .cf-btn');
    typeName('  Viajes ');
    document.querySelectorAll<HTMLElement>('.swatch')[3].click(); // Azul
    document.querySelectorAll<HTMLElement>('.types__opt')[2].click(); // Ambos
    fixture.detectChanges();
    submit();
    const req = ctrl.expectOne(r => r.url === url && r.method === 'POST');
    expect(req.request.body).toEqual({ name: 'Viajes', type: 'both', color: '#2563EB' });
    req.flush(cat('Viajes'));
    ctrl.expectOne(r => r.url === url && r.method === 'GET').flush(base);
  });

  it('editar una categoría con movimientos bloquea el tipo', () => {
    create(base);
    click('[aria-label="Editar Mascotas"]');
    const radios = Array.from(document.querySelectorAll<HTMLButtonElement>('.types__opt'));
    expect(radios.every(r => r.disabled)).toBeTrue();
    expect(document.body.textContent).toContain('El tipo no se puede cambiar porque ya tiene movimientos.');
  });

  it('un 409 del servidor se muestra en el formulario sin cerrarlo', () => {
    create(base);
    click('.head .cf-btn');
    typeName('Otra');
    submit();
    ctrl
      .expectOne(r => r.method === 'POST')
      .flush({ message: 'Ya tienes una categoría con ese nombre.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(document.querySelector('.cf-form-alert')!.textContent).toContain('Ya tienes una categoría');
    expect(document.querySelector('cf-dialog')).not.toBeNull();
  });

  it('si falla la carga, ofrece reintentar', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(CategoriesComponent);
    el = fixture.nativeElement;
    ctrl = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    ctrl.expectOne(r => r.url === url).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(el.textContent).toContain('No pudimos cargar las categorías');
    click('cf-empty-state button');
    ctrl.expectOne(r => r.url === url);
  });
});
