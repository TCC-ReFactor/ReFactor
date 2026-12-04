import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { Index } from './index';
import { AnuncioApiService } from '../../anuncio/anuncio-api.service';

describe('Index', () => {
  let component: Index;
  let fixture: ComponentFixture<Index>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Index],
      providers: [
        provideRouter([]),
        {
          provide: AnuncioApiService,
          useValue: { obterPaginaFeed: () => of({ page: '1', result: [] }) },
        },
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Index);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
