import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { MedicalDataService } from '../../core/services/medical-data.service';
import { ClipboardService } from '../../core/services/clipboard.service';
import { ToastService } from '../../core/services/toast.service';

import { Category } from '../../core/models/category.model';
import { Disease } from '../../core/models/disease.model';
import { Treatment } from '../../core/models/treatment.model';
import { RichTextPipe } from '../../shared/pipes/rich-text.pipe';
import { Recommendation, RecommendationType } from '../../core/models/recommendation.model';
import { AiGeneratedDraft } from '../../core/services/ai-assistant.service';

import { CategoryModalComponent } from './components/category-modal.component';
import { DiseaseModalComponent } from './components/disease-modal.component';
import { TreatmentModalComponent } from './components/treatment-modal.component';
import { RecommendationModalComponent } from './components/recommendation-modal.component';
import { AiAssistantModalComponent } from './components/ai-assistant-modal.component';
import { QuickSearchModalComponent } from './components/quick-search-modal.component';
import { UserManagementModalComponent } from './components/user-management-modal.component';
import { ConfirmDialogModalComponent } from './components/confirm-dialog-modal.component';
import { ProfileModalComponent } from './components/profile-modal.component';
import { DoseCalculatorModalComponent } from './components/dose-calculator-modal.component';
import { ClinicalCalculatorsModalComponent } from './components/clinical-calculators-modal.component';
import { SCALES } from '../../core/utils/clinical-scales';
import { SharedSchemesModalComponent } from './components/shared-schemes-modal.component';
import { FriendsModalComponent } from './components/friends-modal.component';
import { FriendsService } from '../../core/services/friends.service';
import { SharingService } from '../../core/services/sharing.service';
import { UserAvatarComponent } from '../../shared/components/user-avatar.component';
import { getDisplayName } from '../../core/models/user.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RichTextPipe,
    CommonModule,
    FormsModule,
    CategoryModalComponent,
    DiseaseModalComponent,
    TreatmentModalComponent,
    RecommendationModalComponent,
    AiAssistantModalComponent,
    QuickSearchModalComponent,
    UserManagementModalComponent,
    ConfirmDialogModalComponent,
    ProfileModalComponent,
    DoseCalculatorModalComponent,
    ClinicalCalculatorsModalComponent,
    SharedSchemesModalComponent,
    FriendsModalComponent,
    UserAvatarComponent,
  ],
  template: `
    <div class="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-teal-500 selection:text-white">
      
      <!-- Mobile Drawer Navigation -->
      @if (mobileMenuOpen()) {
        <div class="fixed inset-0 z-50 lg:hidden flex">
          <!-- Backdrop -->
          <div
            class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            (click)="mobileMenuOpen.set(false)"
          ></div>

          <!-- Slide Drawer -->
          <div class="relative flex-1 flex flex-col max-w-xs w-full bg-white shadow-2xl z-10 p-5 animate-in slide-in-from-left duration-200">
            <!-- Header -->
            <div class="flex items-center justify-between pb-4 border-b border-slate-100">
              <div class="flex items-center gap-2.5">
                <img src="docsaurio-logo.png" alt="DocSaurio" class="w-9 h-9 object-contain" />
                <div>
                  <h3 class="font-extrabold text-slate-900 text-sm">Doc<span class="text-emerald-600">Saurio</span> 🩺</h3>
                  <p class="text-[10px] text-emerald-700 font-semibold uppercase">Notas Clínicas</p>
                </div>
              </div>
              <button
                type="button"
                (click)="mobileMenuOpen.set(false)"
                class="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <i class="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            <!-- Doctor Profile Card in Drawer -->
            <div
              (click)="showProfileModal.set(true); mobileMenuOpen.set(false)"
              class="my-4 p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3 cursor-pointer hover:bg-slate-100"
              title="Editar mi perfil"
            >
              <app-user-avatar
                [url]="auth.currentUser()?.avatarUrl"
                [name]="auth.currentUser()?.name ?? ''"
                class="w-10 h-10 text-xl border border-slate-200"
              />
              <div class="min-w-0 flex-1">
                <p class="text-xs font-bold text-slate-900 truncate">{{ displayName() }}</p>
                <p class="text-[10px] text-slate-500 truncate">{{ auth.currentUser()?.email }}</p>
                <span
                  class="inline-block mt-0.5 text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full"
                  [ngClass]="auth.isAdmin() ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'"
                >
                  {{ auth.currentUser()?.specialty || (auth.isAdmin() ? 'Administrador' : 'Médico') }}
                </span>
              </div>
            </div>

            <!-- Quick Actions Navigation -->
            <div class="space-y-1.5 flex-1 overflow-y-auto">
              <button
                type="button"
                (click)="mobileTab.set('list'); mobileMenuOpen.set(false)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <i class="fa-solid fa-book-medical text-teal-600 w-5"></i>
                <span>Ver Patologías Clínicas</span>
              </button>

              <button
                type="button"
                (click)="openNewDiseaseModal(); mobileMenuOpen.set(false)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <i class="fa-solid fa-plus-circle text-sky-600 w-5"></i>
                <span>Registrar Patología</span>
              </button>

              <button
                type="button"
                (click)="openNewCategoryModal(); mobileMenuOpen.set(false)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <i class="fa-solid fa-folder-plus text-emerald-600 w-5"></i>
                <span>Nueva Especialidad</span>
              </button>

              <button
                type="button"
                (click)="showSearchModal.set(true); mobileMenuOpen.set(false)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <i class="fa-solid fa-magnifying-glass text-indigo-600 w-5"></i>
                <span>Buscar (Ctrl + K)</span>
              </button>

              <p class="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Herramientas</p>
              <button type="button" (click)="showDoseModal.set(true); mobileMenuOpen.set(false)" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                <i class="fa-solid fa-syringe text-sky-600 w-5"></i><span>Calculadora de dosis</span>
              </button>
              <p class="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Calculadoras y escalas</p>
              @for (c of calcTools; track c.id) {
                <button type="button" (click)="openCalc(c.id); mobileMenuOpen.set(false)" class="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer text-left">
                  <i class="fa-solid text-teal-600 w-5" [ngClass]="c.icon"></i><span>{{ c.label }}</span>
                </button>
              }
              <div class="h-px bg-slate-100 my-1"></div>
              <button type="button" (click)="showSharedModal.set(true); mobileMenuOpen.set(false)" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                <i class="fa-solid fa-people-arrows text-violet-600 w-5"></i><span>Esquemas compartidos</span>
              </button>
              <button type="button" (click)="showFriendsModal.set(true); mobileMenuOpen.set(false)" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                <i class="fa-solid fa-user-group text-fuchsia-600 w-5"></i><span>Amigos</span>
                @if (friends.received().length) { <span class="ml-auto min-w-5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold text-center">{{ friends.received().length }}</span> }
              </button>

              @if (auth.isAdmin()) {
                <button
                  type="button"
                  (click)="showUserManagementModal.set(true); mobileMenuOpen.set(false)"
                  class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                >
                  <i class="fa-solid fa-users-gear text-amber-600 w-5"></i>
                  <span>Gestión de Usuarios</span>
                </button>
              }
            </div>

            <!-- Drawer Footer: Logout -->
            <div class="pt-4 border-t border-slate-100 mt-auto">
              <button
                type="button"
                (click)="auth.logout(); mobileMenuOpen.set(false)"
                class="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
              >
                <i class="fa-solid fa-arrow-right-from-bracket"></i>
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Top Navigation Header -->
      <header class="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div class="flex items-center justify-between h-16 gap-2 sm:gap-4">
            
            <!-- Brand -->
            <div class="flex items-center gap-3">
              <button
                type="button"
                (click)="mobileMenuOpen.set(!mobileMenuOpen())"
                class="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Abrir menú"
              >
                <i class="fa-solid fa-bars text-lg"></i>
              </button>

              <div class="flex items-center gap-3">
                <img
                  src="docsaurio-logo.png"
                  alt="DocSaurio Logo"
                  class="w-9 h-9 sm:w-11 sm:h-11 object-contain drop-shadow-sm hover:scale-105 transition-transform"
                />
                <div>
                  <h1 class="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 leading-none flex items-center gap-1">
                    Doc<span class="text-emerald-600">Saurio</span>
                    <span class="text-xs">🩺</span>
                  </h1>
                  <span class="hidden sm:block text-[10px] font-semibold text-emerald-700 tracking-wider uppercase mt-0.5">
                    Notas Clínicas & Herramientas
                  </span>
                </div>
              </div>
            </div>

            <!-- Global Search Bar trigger (Ctrl + K) -->
            <div class="flex-1 max-w-md hidden md:block">
              <button
                type="button"
                (click)="showSearchModal.set(true)"
                class="w-full flex items-center justify-between px-3.5 py-2 text-xs text-slate-400 bg-slate-100 hover:bg-slate-200/70 border border-slate-200 rounded-xl transition shadow-xs cursor-pointer"
              >
                <span class="flex items-center gap-2">
                  <i class="fa-solid fa-magnifying-glass text-slate-400"></i>
                  <span>Buscar patología, código CIE-10 o fármaco...</span>
                </span>
                <kbd class="px-2 py-0.5 text-[10px] font-mono font-medium text-slate-500 bg-white border border-slate-200 rounded shadow-xs">
                  Ctrl + K
                </kbd>
              </button>
            </div>

            <!-- Right Controls: Role toggle, User Admin, Profile -->
            <div class="flex items-center gap-2.5">
              
              <!-- Search mobile icon -->
              <button
                type="button"
                (click)="showSearchModal.set(true)"
                class="md:hidden p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                title="Buscar"
              >
                <i class="fa-solid fa-magnifying-glass text-base"></i>
              </button>

              <!-- Herramientas -->
              <div class="relative hidden lg:block">
                <button
                  type="button"
                  (click)="showToolsMenu.set(!showToolsMenu())"
                  class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                  title="Herramientas clínicas"
                >
                  <i class="fa-solid fa-toolbox"></i>
                  <span class="hidden md:inline">Herramientas</span>
                  @if (friends.received().length) { <span class="w-2 h-2 rounded-full bg-rose-600" title="Tienes solicitudes de amistad"></span> }
                  <i class="fa-solid fa-caret-down text-[10px]"></i>
                </button>
                @if (showToolsMenu()) {
                  <div class="fixed inset-0 z-40" (click)="showToolsMenu.set(false)"></div>
                  <div class="absolute right-0 mt-2 w-60 z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5">
                    <button type="button" (click)="showDoseModal.set(true); showToolsMenu.set(false)" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer text-left">
                      <i class="fa-solid fa-syringe text-sky-600 w-4"></i><span>Calculadora de dosis</span>
                    </button>
                    <button type="button" (click)="openCalc('bmi'); showToolsMenu.set(false)" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer text-left">
                      <i class="fa-solid fa-calculator text-teal-600 w-4"></i><span>Calculadoras clínicas</span>
                    </button>
                    <button type="button" (click)="showSharedModal.set(true); showToolsMenu.set(false)" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer text-left">
                      <i class="fa-solid fa-people-arrows text-violet-600 w-4"></i><span>Esquemas compartidos</span>
                    </button>
                    <button type="button" (click)="showFriendsModal.set(true); showToolsMenu.set(false)" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer text-left">
                      <i class="fa-solid fa-user-group text-fuchsia-600 w-4"></i><span>Amigos</span>
                      @if (friends.received().length) { <span class="ml-auto min-w-5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold text-center">{{ friends.received().length }}</span> }
                    </button>
                  </div>
                }
              </div>

              <!-- Admin Users Panel (Only visible for real administrators) -->
              @if (auth.isAdmin()) {
                <button
                  type="button"
                  (click)="showUserManagementModal.set(true)"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                  title="Gestión de Usuarios del Sistema (Vista de Administrador)"
                >
                  <i class="fa-solid fa-users-gear text-amber-400 text-xs"></i>
                  <span class="hidden md:inline">Gestión Usuarios</span>
                </button>
              }

              <!-- User avatar / Logout -->
              <div class="flex items-center gap-2 pl-2 border-l border-slate-200">
                <button
                  type="button"
                  (click)="showProfileModal.set(true)"
                  class="flex items-center gap-2 rounded-full hover:bg-slate-100 pr-2 cursor-pointer transition"
                  title="Mi perfil"
                >
                  <app-user-avatar
                    [url]="auth.currentUser()?.avatarUrl"
                    [name]="auth.currentUser()?.name ?? ''"
                    class="w-8 h-8 text-base border border-slate-200"
                  />
                  <span class="hidden md:inline text-xs font-semibold text-slate-700 max-w-[10rem] truncate">{{ displayName() }}</span>
                </button>
                <button
                  type="button"
                  (click)="auth.logout()"
                  class="text-xs text-rose-600 hover:text-rose-700 font-medium p-1.5 rounded-lg hover:bg-rose-50 transition"
                  title="Cerrar Sesión"
                >
                  <i class="fa-solid fa-arrow-right-from-bracket"></i>
                </button>
              </div>

            </div>

          </div>
        </div>
      </header>

      <!-- Subheader: Horizontal Categories Quick Bar -->
      <section class="bg-white border-b border-slate-200/60 py-2.5 px-3 sm:px-6 lg:px-8">
        <div class="max-w-7xl mx-auto flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          <div class="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              (click)="medical.selectCategory(null)"
              [class.bg-slate-900]="medical.selectedCategoryId() === null"
              [class.text-white]="medical.selectedCategoryId() === null"
              [class.bg-slate-100]="medical.selectedCategoryId() !== null"
              [class.text-slate-700]="medical.selectedCategoryId() !== null"
              class="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer hover:bg-slate-200/80"
            >
              <i class="fa-solid fa-layer-group mr-1"></i> Todas las Especialidades
            </button>

            @for (cat of medical.categories(); track cat.id) {
              <button
                type="button"
                (click)="medical.selectCategory(cat.id)"
                [style.background-color]="medical.selectedCategoryId() === cat.id ? cat.color : ''"
                [style.color]="medical.selectedCategoryId() === cat.id ? '#ffffff' : ''"
                [class.bg-slate-100]="medical.selectedCategoryId() !== cat.id"
                [class.text-slate-700]="medical.selectedCategoryId() !== cat.id"
                class="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 hover:opacity-90"
              >
                <i class="fa-solid" [ngClass]="cat.icon || 'fa-folder'"></i>
                <span>{{ cat.name }}</span>
              </button>
            }
          </div>

          <!-- New Category Button -->
          <button
            type="button"
            (click)="openNewCategoryModal()"
            class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-full border border-teal-200 whitespace-nowrap transition cursor-pointer shrink-0 ml-2"
          >
            <i class="fa-solid fa-plus"></i> Nueva Categoría
          </button>
        </div>
      </section>

      <!-- Main Workspace (Master - Detail Grid) -->
      <main class="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6 flex-1">
        
        <!-- Mobile Segmented View Switcher (Visible only on < lg screens) -->
        <div class="lg:hidden flex items-center bg-slate-200/80 p-1 rounded-2xl mb-4 text-xs font-bold shadow-inner">
          <button
            type="button"
            (click)="mobileTab.set('list')"
            [class.bg-white]="mobileTab() === 'list'"
            [class.text-slate-900]="mobileTab() === 'list'"
            [class.shadow-xs]="mobileTab() === 'list'"
            [class.text-slate-600]="mobileTab() !== 'list'"
            class="flex-1 py-2.5 rounded-xl transition text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <i class="fa-solid fa-book-medical text-teal-600"></i>
            <span>Patologías ({{ medical.filteredDiseases().length }})</span>
          </button>

          <button
            type="button"
            (click)="mobileTab.set('detail')"
            [class.bg-white]="mobileTab() === 'detail'"
            [class.text-slate-900]="mobileTab() === 'detail'"
            [class.shadow-xs]="mobileTab() === 'detail'"
            [class.text-slate-600]="mobileTab() !== 'detail'"
            class="flex-1 py-2.5 rounded-xl transition text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <i class="fa-solid fa-file-prescription text-sky-600"></i>
            <span>Esquema Clínico</span>
            @if (medical.activeDisease()) {
              <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
            }
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          <!-- LEFT COLUMN: Diseases Master List (4 cols) -->
          <aside
            class="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col"
            [class.hidden]="mobileTab() !== 'list' && isMobileView()"
          >
            <!-- Header of Master List -->
            <div class="p-4 border-b border-slate-100 bg-slate-50/60">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <i class="fa-solid fa-book-medical text-teal-600"></i> Patologías Clínicas
                </span>
                <span class="text-[11px] font-semibold bg-slate-200/70 text-slate-700 px-2 py-0.5 rounded-full">
                  {{ medical.filteredDiseases().length }}
                </span>
              </div>

              <!-- Filter Search Input -->
              <div class="relative">
                <input
                  type="text"
                  [ngModel]="medical.searchQuery()"
                  (ngModelChange)="medical.searchQuery.set($event)"
                  placeholder="Filtrar patologías..."
                  class="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                />
                <i class="fa-solid fa-magnifying-glass text-slate-400 absolute left-2.5 top-2.5 text-xs"></i>
              </div>
            </div>

            <!-- List of Diseases -->
            <div class="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              @for (disease of medical.filteredDiseases(); track disease.id) {
                <div
                  (click)="selectDisease(disease.id)"
                  class="p-4 cursor-pointer transition hover:bg-slate-50 relative group"
                  [class.bg-teal-50/60]="medical.selectedDiseaseId() === disease.id"
                  [class.border-l-4]="medical.selectedDiseaseId() === disease.id"
                  [class.border-l-teal-600]="medical.selectedDiseaseId() === disease.id"
                >
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-2 mb-1 flex-wrap">
                        <span class="font-mono text-[11px] font-bold text-teal-700 bg-teal-100/70 px-1.5 py-0.5 rounded">
                          {{ disease.code }}
                        </span>
                      </div>

                      <h3 class="text-sm font-bold text-slate-800 leading-snug truncate group-hover:text-teal-700 transition">
                        {{ disease.name }}
                      </h3>
                      
                      <p class="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                        {{ disease.description }}
                      </p>
                    </div>

                    <!-- Disease Options (Edit/Delete) -->
                    <div class="flex items-center gap-0.5 shrink-0">
                    <div class="md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition flex items-center gap-0.5">
                      <button
                        type="button"
                        (click)="openEditDiseaseModal(disease, $event)"
                        class="p-2 md:p-1 text-slate-400 hover:text-teal-700 rounded"
                        title="Editar Patología"
                      >
                        <i class="fa-solid fa-pen text-xs"></i>
                      </button>
                      <button
                        type="button"
                        (click)="confirmDeleteDisease(disease, $event)"
                        class="p-2 md:p-1 text-slate-400 hover:text-rose-600 rounded"
                        title="Eliminar Patología"
                      >
                        <i class="fa-regular fa-trash-can text-xs"></i>
                      </button>
                    </div>
                      <button
                        type="button"
                        (click)="confirmShareDisease(disease, $event)"
                        class="p-2 md:p-1 text-violet-500 hover:text-violet-700 rounded cursor-pointer"
                        title="Compartir con mis amigos"
                        [attr.aria-label]="'Compartir ' + disease.name + ' con mis amigos'"
                      >
                        <i class="fa-solid fa-share-nodes text-xs"></i>
                      </button>
                    </div>
                  </div>
                </div>
              } @empty {
                <div class="p-8 text-center">
                  <i class="fa-solid fa-clipboard-question text-3xl text-slate-300 mb-2"></i>
                  <p class="text-xs font-semibold text-slate-600">No hay patologías que coincidan</p>
                  <p class="text-[11px] text-slate-400 mt-1">Prueba cambiando los filtros o registra una nueva</p>
                </div>
              }
            </div>

            <!-- Footer of Master List: Add Button -->
            <div class="p-3 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                (click)="openNewDiseaseModal()"
                class="w-full py-2 px-3 text-xs font-semibold text-teal-700 bg-white hover:bg-teal-50 border border-teal-200 rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <i class="fa-solid fa-plus"></i> Registrar Nueva Patología
              </button>
            </div>
          </aside>

          <!-- RIGHT COLUMN: Detail Workspace (8 cols) -->
          <section
            class="lg:col-span-8 space-y-4 sm:space-y-6"
            [class.hidden]="mobileTab() !== 'detail' && isMobileView()"
          >
            <!-- Mobile back to list button -->
            <div class="lg:hidden flex items-center justify-between pb-1">
              <button
                type="button"
                (click)="mobileTab.set('list')"
                class="inline-flex items-center gap-2 text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200/80 px-3.5 py-2 rounded-xl hover:bg-teal-100 transition active:scale-95 cursor-pointer shadow-xs"
              >
                <i class="fa-solid fa-arrow-left"></i>
                <span>Ver todas las patologías</span>
              </button>

              <button
                type="button"
                (click)="openNewDiseaseModal()"
                class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition cursor-pointer"
              >
                <i class="fa-solid fa-plus text-teal-600"></i>
                <span>Nueva</span>
              </button>
            </div>
            
            @if (medical.activeDisease(); as disease) {
              
              <!-- Disease Header Card -->
              <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6 relative overflow-hidden">
                <div class="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-sky-500 via-teal-500 to-indigo-500"></div>

                <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div class="space-y-1.5">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="font-mono text-xs font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-md">
                        CIE-10: {{ disease.code }}
                      </span>

                      @if (medical.activeDiseaseCategory(); as cat) {
                        <span
                          class="text-xs font-semibold px-2.5 py-0.5 rounded-full text-white"
                          [style.background-color]="cat.color"
                        >
                          <i class="fa-solid mr-1" [ngClass]="cat.icon"></i> {{ cat.name }}
                        </span>
                      }
                    </div>

                    <h2 class="text-2xl font-extrabold text-slate-900 tracking-tight">
                      {{ disease.name }}
                      <button
                        type="button"
                        (click)="confirmShareDisease(disease)"
                        class="ml-1 p-1.5 align-middle text-base leading-none text-violet-600 hover:text-violet-800 hover:bg-violet-50 rounded-lg transition cursor-pointer"
                        title="Compartir con mis amigos"
                        [attr.aria-label]="'Compartir ' + disease.name + ' con mis amigos'"
                      >
                        <i class="fa-solid fa-share-nodes"></i>
                      </button>
                    </h2>

                    <p class="text-xs text-slate-600 leading-relaxed max-w-3xl pt-1">
                      {{ disease.description }}
                    </p>
                  </div>

                  <!-- Quick Disease Actions -->
                  <div class="flex flex-wrap items-center gap-1.5 self-start">
                    <button
                      type="button"
                      (click)="openAiAssistantForDisease()"
                      class="px-3 py-1.5 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                      title="Generar propuesta terapéutica con IA"
                    >
                      <i class="fa-solid fa-wand-magic-sparkles text-purple-600"></i>
                      <span>Asistente IA</span>
                    </button>

                    <button
                      type="button"
                      (click)="openEditDiseaseModal(disease)"
                      class="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg border border-slate-200 transition"
                      title="Editar Patología"
                    >
                      <i class="fa-solid fa-pen text-xs"></i>
                    </button>
                  </div>
                </div>

                <!-- Treatments Tabs -->
                <div class="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3 overflow-x-auto">
                  <div class="flex items-center gap-1.5">
                    @for (treat of medical.treatmentsForActiveDisease(); track treat.id) {
                      <button
                        type="button"
                        (click)="medical.selectTreatment(treat.id)"
                        [class.bg-sky-600]="medical.activeTreatment()?.id === treat.id"
                        [class.text-white]="medical.activeTreatment()?.id === treat.id"
                        [class.shadow-sm]="medical.activeTreatment()?.id === treat.id"
                        [class.bg-slate-100]="medical.activeTreatment()?.id !== treat.id"
                        [class.text-slate-700]="medical.activeTreatment()?.id !== treat.id"
                        class="px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer hover:opacity-90 flex items-center gap-2"
                      >
                        <i class="fa-solid fa-file-prescription"></i>
                        <span>{{ treat.name }}</span>
                      </button>
                    }
                  </div>

                  <!-- Add Treatment Button -->
                  <button
                    type="button"
                    (click)="openNewTreatmentModal()"
                    class="px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg border border-sky-200 whitespace-nowrap transition flex items-center gap-1 cursor-pointer"
                  >
                    <i class="fa-solid fa-plus"></i> Nuevo Esquema
                  </button>
                </div>
              </div>

              <!-- Treatment Details & Prescriptions Area -->
              @if (medical.activeTreatment(); as treatment) {
                
                <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-6">
                  
                  <!-- Top Bar: Title, Duration, and CLIPBOARD QUICK COPY BUTTONS (RF-07) -->
                  <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <div class="flex items-center gap-2">
                        <h3 class="text-lg font-bold text-slate-800">{{ treatment.name }}</h3>
                        <span class="inline-flex items-center gap-1 text-[11px] font-semibold bg-sky-50 text-sky-700 px-2.5 py-0.5 rounded-full border border-sky-100">
                          <i class="fa-regular fa-clock"></i> {{ treatment.duration }}
                        </span>
                      </div>
                      <p class="text-[11px] text-slate-400 mt-0.5">
                        Registrado para la atención ambulatoria y hospitalaria
                      </p>
                    </div>

                    <!-- THREE QUICK COPY ACTION BUTTONS (RF-07) -->
                    <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full md:w-auto">
                      
                      <!-- Button 1: COPIAR TODO -->
                      <button
                        type="button"
                        (click)="copyAll(disease, treatment)"
                        class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 rounded-xl shadow-md shadow-teal-600/20 transition cursor-pointer active:scale-95"
                        title="Copia el texto del tratamiento y recomendaciones sin emojis ni textos adicionales"
                      >
                        <i class="fa-solid fa-clipboard-check text-sm"></i>
                        <span>Copiar Todo</span>
                      </button>

                      <!-- Button 2: COPIAR SOLO TRATAMIENTO -->
                      <button
                        type="button"
                        (click)="copyTreatment(disease, treatment)"
                        class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition cursor-pointer"
                        title="Copia únicamente el texto de la prescripción"
                      >
                        <i class="fa-solid fa-pills text-sky-600"></i>
                        <span>Copiar Tratamiento</span>
                      </button>

                      <!-- Button 3: COPIAR SOLO RECOMENDACIONES -->
                      <button
                        type="button"
                        (click)="copyRecommendations(disease)"
                        class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition cursor-pointer"
                        title="Copia las recomendaciones en texto limpio sin emojis"
                      >
                        <i class="fa-solid fa-list-ul text-amber-600"></i>
                        <span>Copiar Recomendaciones</span>
                      </button>

                      <!-- Treatment Options Dropdown / Actions -->
                      <button
                        type="button"
                        (click)="openEditTreatmentModal(treatment)"
                        class="p-2 text-slate-400 hover:text-slate-700 rounded-lg border border-slate-200 hover:bg-slate-50 transition"
                        title="Editar Esquema"
                      >
                        <i class="fa-solid fa-pen-to-square text-xs"></i>
                      </button>

                      <button
                        type="button"
                        (click)="confirmDeleteTreatment(treatment)"
                        class="p-2 text-slate-400 hover:text-rose-600 rounded-lg border border-slate-200 hover:bg-rose-50 transition"
                        title="Eliminar Esquema"
                      >
                        <i class="fa-regular fa-trash-can text-xs"></i>
                      </button>

                    </div>
                  </div>

                  <!-- Regimen Posology Card -->
                  <div class="space-y-2">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <i class="fa-solid fa-capsules text-sky-600"></i> Prescripción Farmacológica
                      </span>
                      
                      <!-- AI Clarifier shortcut button -->
                      <button
                        type="button"
                        (click)="openAiClarifier(treatment)"
                        class="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <i class="fa-solid fa-spell-check"></i> Optimizar texto con IA
                      </button>
                    </div>

                    <div
                      class="rich-content p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-800 leading-relaxed shadow-inner"
                      [innerHTML]="treatment.regimen | richText"
                    ></div>
                  </div>

                  <!-- Clinical Notes -->
                  @if (treatment.clinicalNotes) {
                    <div class="p-4 rounded-xl bg-sky-50/70 border border-sky-100 flex items-start gap-3 text-xs text-sky-950">
                      <i class="fa-solid fa-circle-info text-sky-600 text-sm mt-0.5"></i>
                      <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-2 mb-1">
                          <span class="font-bold">Notas Clínicas & Precauciones Farmacológicas:</span>
                          <button
                            type="button"
                            (click)="copyClinicalNotes(treatment.clinicalNotes)"
                            class="text-sky-700 hover:text-sky-900 text-xs font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                            title="Copiar texto de notas"
                          >
                            <i class="fa-regular fa-copy"></i> Copiar Notas
                          </button>
                        </div>
                        <div class="rich-content leading-relaxed text-sky-900" [innerHTML]="treatment.clinicalNotes | richText"></div>
                      </div>
                    </div>
                  }

                </div>

                <!-- RECOMMENDATIONS SECTION (RF-05) -->
                <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-4">
                  
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h4 class="text-base font-bold text-slate-800 flex items-center gap-2">
                        <i class="fa-solid fa-shield-heart text-teal-600"></i>
                        Recomendaciones y Criterios Clínicos al Paciente
                      </h4>
                      <p class="text-xs text-slate-500">
                        Cuidados integrales, régimen alimentario, advertencias e instrucciones
                      </p>
                    </div>

                    <button
                      type="button"
                      (click)="openNewRecommendationModal()"
                      class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-xs transition cursor-pointer self-start sm:self-auto"
                    >
                      <i class="fa-solid fa-plus"></i> Añadir Recomendación
                    </button>
                  </div>

                  <!-- Recommendation Filter Chips -->
                  <div class="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                    <button
                      type="button"
                      (click)="medical.recommendationFilterType.set('all')"
                      [class.bg-slate-900]="medical.recommendationFilterType() === 'all'"
                      [class.text-white]="medical.recommendationFilterType() === 'all'"
                      [class.bg-slate-100]="medical.recommendationFilterType() !== 'all'"
                      [class.text-slate-600]="medical.recommendationFilterType() !== 'all'"
                      class="px-2.5 py-1 rounded-full font-medium transition cursor-pointer"
                    >
                      Todas ({{ medical.recommendationsForActiveTreatment().length }})
                    </button>

                    <button
                      type="button"
                      (click)="medical.recommendationFilterType.set('general')"
                      [class.bg-sky-600]="medical.recommendationFilterType() === 'general'"
                      [class.text-white]="medical.recommendationFilterType() === 'general'"
                      [class.bg-sky-50]="medical.recommendationFilterType() !== 'general'"
                      [class.text-sky-700]="medical.recommendationFilterType() !== 'general'"
                      class="px-2.5 py-1 rounded-full font-medium transition cursor-pointer"
                    >
                      Cuidados Generales
                    </button>

                    <button
                      type="button"
                      (click)="medical.recommendationFilterType.set('diet')"
                      [class.bg-emerald-600]="medical.recommendationFilterType() === 'diet'"
                      [class.text-white]="medical.recommendationFilterType() === 'diet'"
                      [class.bg-emerald-50]="medical.recommendationFilterType() !== 'diet'"
                      [class.text-emerald-700]="medical.recommendationFilterType() !== 'diet'"
                      class="px-2.5 py-1 rounded-full font-medium transition cursor-pointer"
                    >
                      Dieta
                    </button>

                    <button
                      type="button"
                      (click)="medical.recommendationFilterType.set('indication')"
                      [class.bg-purple-600]="medical.recommendationFilterType() === 'indication'"
                      [class.text-white]="medical.recommendationFilterType() === 'indication'"
                      [class.bg-purple-50]="medical.recommendationFilterType() !== 'indication'"
                      [class.text-purple-700]="medical.recommendationFilterType() !== 'indication'"
                      class="px-2.5 py-1 rounded-full font-medium transition cursor-pointer"
                    >
                      Indicaciones
                    </button>

                    <button
                      type="button"
                      (click)="medical.recommendationFilterType.set('alarm_sign')"
                      [class.bg-rose-600]="medical.recommendationFilterType() === 'alarm_sign'"
                      [class.text-white]="medical.recommendationFilterType() === 'alarm_sign'"
                      [class.bg-rose-50]="medical.recommendationFilterType() !== 'alarm_sign'"
                      [class.text-rose-700]="medical.recommendationFilterType() !== 'alarm_sign'"
                      class="px-2.5 py-1 rounded-full font-medium transition cursor-pointer flex items-center gap-1"
                    >
                      <i class="fa-solid fa-triangle-exclamation"></i> Signos de Alarma
                    </button>
                  </div>

                  <!-- Recommendation List Items -->
                  <div class="space-y-3">
                    @for (rec of medical.recommendationsForActiveTreatment(); track rec.id) {
                      <div
                        class="p-4 rounded-xl border transition group"
                        [ngClass]="{
                          'bg-white border-slate-200 hover:border-slate-300': rec.type !== 'alarm_sign',
                          'bg-rose-50/40 border-rose-200/80 shadow-xs ring-1 ring-rose-500/10': rec.type === 'alarm_sign'
                        }"
                      >
                        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          
                          <div class="flex items-start gap-3 flex-1 min-w-0">
                            <!-- Type Icon -->
                            <div
                              class="w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 mt-0.5"
                              [ngClass]="{
                                'bg-sky-100 text-sky-700': rec.type === 'general',
                                'bg-emerald-100 text-emerald-700': rec.type === 'diet',
                                'bg-purple-100 text-purple-700': rec.type === 'indication',
                                'bg-rose-100 text-rose-700': rec.type === 'alarm_sign'
                              }"
                            >
                              <i class="fa-solid" [ngClass]="getRecommendationIcon(rec.type)"></i>
                            </div>

                            <div class="flex-1 min-w-0">
                              <div class="flex items-center gap-2 mb-1 flex-wrap">
                                <span class="text-xs font-bold text-slate-800">{{ rec.title }}</span>
                                <span
                                  class="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full"
                                  [ngClass]="{
                                    'bg-sky-50 text-sky-700 border border-sky-200': rec.type === 'general',
                                    'bg-emerald-50 text-emerald-700 border border-emerald-200': rec.type === 'diet',
                                    'bg-purple-50 text-purple-700 border border-purple-200': rec.type === 'indication',
                                    'bg-rose-100 text-rose-800 font-bold border border-rose-300': rec.type === 'alarm_sign'
                                  }"
                                >
                                  {{ getRecommendationLabel(rec.type) }}
                                </span>
                              </div>

                              <div class="rich-content text-xs text-slate-600 leading-relaxed" [innerHTML]="rec.description | richText"></div>
                            </div>
                          </div>

                          <!-- Action buttons: Copy, Reorder, Edit, Delete -->
                          <div class="flex items-center justify-end gap-1 sm:opacity-70 sm:group-hover:opacity-100 transition shrink-0 self-end sm:self-start pt-2 sm:pt-0 border-t border-slate-100 sm:border-0 w-full sm:w-auto">
                            
                            <!-- Copy Single -->
                            <button
                              type="button"
                              (click)="copySingleRecommendation(rec)"
                              class="p-2 md:p-1 text-slate-400 hover:text-amber-700 rounded hover:bg-slate-100"
                              title="Copiar recomendación (sin emojis)"
                            >
                              <i class="fa-regular fa-copy text-xs"></i>
                            </button>

                            <!-- Move Up -->
                            <button
                              type="button"
                              (click)="medical.moveRecommendation(rec.id, 'up')"
                              class="p-2 md:p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
                              title="Subir prioridad"
                            >
                              <i class="fa-solid fa-arrow-up text-xs"></i>
                            </button>

                            <!-- Move Down -->
                            <button
                              type="button"
                              (click)="medical.moveRecommendation(rec.id, 'down')"
                              class="p-2 md:p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
                              title="Bajar prioridad"
                            >
                              <i class="fa-solid fa-arrow-down text-xs"></i>
                            </button>

                            <!-- Edit -->
                            <button
                              type="button"
                              (click)="openEditRecommendationModal(rec)"
                              class="p-2 md:p-1 text-slate-400 hover:text-teal-700 rounded hover:bg-slate-100"
                              title="Editar"
                            >
                              <i class="fa-solid fa-pen text-xs"></i>
                            </button>

                            <!-- Delete -->
                            <button
                              type="button"
                              (click)="confirmDeleteRecommendation(rec)"
                              class="p-2 md:p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-100 cursor-pointer"
                              title="Eliminar"
                            >
                              <i class="fa-regular fa-trash-can text-xs"></i>
                            </button>
                          </div>

                        </div>
                      </div>
                    } @empty {
                      <div class="p-6 text-center border-2 border-dashed border-slate-200 rounded-xl">
                        <i class="fa-solid fa-notes-medical text-2xl text-slate-300 mb-1"></i>
                        <p class="text-xs font-semibold text-slate-600">No hay recomendaciones registradas para este esquema</p>
                        <p class="text-[11px] text-slate-400 mt-1">Haz clic en "Añadir Recomendación" o genera pautas con el Asistente IA</p>
                      </div>
                    }
                  </div>

                </div>

              } @else {
                <!-- Empty state when disease has no treatment yet -->
                <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
                  <div class="w-14 h-14 bg-sky-100 text-sky-600 rounded-2xl flex items-center justify-center mx-auto text-2xl">
                    <i class="fa-solid fa-file-prescription"></i>
                  </div>
                  <div>
                    <h3 class="text-base font-bold text-slate-800">Esta patología aún no tiene esquemas terapéuticos</h3>
                    <p class="text-xs text-slate-500 mt-1">
                      Crea un esquema de forma manual o deja que el Asistente Clínico IA elabore un borrador completo.
                    </p>
                  </div>
                  <div class="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      (click)="openNewTreatmentModal()"
                      class="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-xs transition"
                    >
                      <i class="fa-solid fa-plus mr-1"></i> Crear Esquema
                    </button>
                    <button
                      type="button"
                      (click)="openAiAssistantForDisease()"
                      class="px-4 py-2 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl shadow-xs transition"
                    >
                      <i class="fa-solid fa-wand-magic-sparkles mr-1"></i> Generar con Asistente IA
                    </button>
                  </div>
                </div>
              }

            } @else {
              <!-- Empty state when no disease is selected -->
              <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <div class="w-16 h-16 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto text-2xl mb-2">
                  <i class="fa-solid fa-heart-pulse"></i>
                </div>
                <h3 class="text-base font-bold text-slate-800">No tienes patologías registradas todavía</h3>
                <p class="text-xs text-slate-500 max-w-sm mx-auto">
                  Tus esquemas clínicos, tratamientos y notas se guardan de forma privada y exclusiva para tu cuenta médica.
                </p>
                <div class="pt-2">
                  <button
                    type="button"
                    (click)="openNewDiseaseModal()"
                    class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-xs transition cursor-pointer"
                  >
                    <i class="fa-solid fa-plus"></i> Registrar Primera Patología
                  </button>
                </div>
              </div>
            }

          </section>

        </div>
      </main>

      <!-- Footer -->
      <footer class="mt-auto border-t border-slate-200/80 bg-white/90 backdrop-blur-xs py-4 px-6 z-10">
        <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div class="flex items-center gap-2">
            <img src="docsaurio-logo.png" alt="DocSaurio" class="w-7 h-7 object-contain" />
            <span class="font-bold text-slate-800 tracking-tight">DocSaurio</span>
            <span class="text-slate-300">•</span>
            <span>Notas Clínicas & Herramientas Médicas</span>
          </div>
          <div class="flex items-center gap-1.5 text-slate-600">
            <span>Created by</span>
            <span class="font-semibold text-slate-800">Royer Sarmiento</span>
            <span class="text-slate-400">&</span>
            <span class="font-semibold text-slate-800">Luis Eraso</span>
          </div>
        </div>
      </footer>

      <!-- ================= MODALS ================= -->

      <!-- Category Modal -->
      @if (showCategoryModal()) {
        <app-category-modal
          [category]="editingCategory()"
          (close)="showCategoryModal.set(false)"
          (save)="saveCategory($event)"
        ></app-category-modal>
      }

      <!-- Disease Modal -->
      @if (showDiseaseModal()) {
        <app-disease-modal
          [disease]="editingDisease()"
          [categories]="medical.categories()"
          [defaultCategoryId]="medical.selectedCategoryId()"
          (close)="showDiseaseModal.set(false)"
          (save)="saveDisease($event)"
        ></app-disease-modal>
      }

      <!-- Treatment Modal -->
      @if (showTreatmentModal()) {
        <app-treatment-modal
          [treatment]="editingTreatment()"
          [diseaseId]="medical.activeDisease()!.id"
          (close)="showTreatmentModal.set(false)"
          (openAiModal)="openAiAssistantForDisease()"
          (save)="saveTreatment($event)"
        ></app-treatment-modal>
      }

      <!-- Recommendation Modal -->
      @if (showRecommendationModal()) {
        <app-recommendation-modal
          [recommendation]="editingRecommendation()"
          [treatmentId]="medical.activeTreatment()!.id"
          [currentCount]="medical.recommendationsForActiveTreatment().length"
          (close)="showRecommendationModal.set(false)"
          (save)="saveRecommendation($event)"
        ></app-recommendation-modal>
      }

      <!-- AI Assistant Modal -->
      @if (showAiModal()) {
        <app-ai-assistant-modal
          [disease]="medical.activeDisease()!"
          [category]="medical.activeDiseaseCategory()"
          [initialRegimen]="aiInitialRegimen()"
          (close)="showAiModal.set(false)"
          (applyDraft)="onApplyAiDraft($event)"
          (applyText)="onApplyAiText($event)"
        ></app-ai-assistant-modal>
      }

      <!-- Instant Search Modal (Ctrl + K) -->
      @if (showSearchModal()) {
        <app-quick-search-modal
          (close)="showSearchModal.set(false)"
        ></app-quick-search-modal>
      }

      <!-- Profile Modal -->
      @if (showProfileModal()) {
        <app-profile-modal (closed)="showProfileModal.set(false)"></app-profile-modal>
      }

      @if (showDoseModal()) {
        <app-dose-calculator-modal (closed)="showDoseModal.set(false)"></app-dose-calculator-modal>
      }
      @if (showCalcModal()) {
        <app-clinical-calculators-modal [initialTab]="calcTab()" (closed)="showCalcModal.set(false)"></app-clinical-calculators-modal>
      }
      @if (showSharedModal()) {
        <app-shared-schemes-modal (closed)="showSharedModal.set(false)" (openFriends)="showSharedModal.set(false); showFriendsModal.set(true)"></app-shared-schemes-modal>
      }
      @if (showFriendsModal()) {
        <app-friends-modal (closed)="showFriendsModal.set(false)"></app-friends-modal>
      }

      <!-- User Management Modal -->
      @if (showUserManagementModal()) {
        <app-user-management-modal
          (close)="showUserManagementModal.set(false)"
        ></app-user-management-modal>
      }

      <!-- Custom Confirmation Dialog Modal -->
      @if (confirmDialogState().isOpen) {
        <app-confirm-dialog-modal
          [title]="confirmDialogState().title"
          [message]="confirmDialogState().message"
          [itemName]="confirmDialogState().itemName"
          [confirmText]="confirmDialogState().confirmText || 'Sí, eliminar'"
          [type]="confirmDialogState().type || 'danger'"
          [icon]="confirmDialogState().icon || 'fa-triangle-exclamation'"
          (cancel)="closeConfirmDialog()"
          (confirm)="onDialogConfirm()"
        ></app-confirm-dialog-modal>
      }

    </div>
  `,
})
export class DashboardComponent {
  protected readonly auth = inject(AuthService);
  protected readonly medical = inject(MedicalDataService);
  protected readonly clipboard = inject(ClipboardService);
  protected readonly toast = inject(ToastService);
  protected readonly friends = inject(FriendsService);
  private readonly sharing = inject(SharingService);
  private readonly router = inject(Router);

  constructor() {
    // Para avisar de solicitudes de amistad pendientes
    this.friends.load();
  }

  // Responsive mobile navigation tab ('list' = Patologías, 'detail' = Tratamiento)
  mobileTab = signal<'list' | 'detail'>('list');

  // Responsive mobile menu state
  mobileMenuOpen = signal(false);

  // Custom confirmation dialog state
  confirmDialogState = signal<{
    isOpen: boolean;
    title: string;
    message: string;
    itemName?: string;
    confirmText?: string;
    type?: 'danger' | 'warning' | 'info';
    icon?: string;
    onConfirm?: () => Promise<void> | void;
  }>({
    isOpen: false,
    title: '',
    message: '',
  });

  closeConfirmDialog(): void {
    this.confirmDialogState.update(s => ({ ...s, isOpen: false }));
  }

  async onDialogConfirm(): Promise<void> {
    const action = this.confirmDialogState().onConfirm;
    this.closeConfirmDialog();
    if (action) {
      await action();
    }
  }

  // Modal display states
  showCategoryModal = signal(false);
  editingCategory = signal<Category | null>(null);

  showDiseaseModal = signal(false);
  editingDisease = signal<Disease | null>(null);

  showTreatmentModal = signal(false);
  editingTreatment = signal<Treatment | null>(null);

  showRecommendationModal = signal(false);
  editingRecommendation = signal<Recommendation | null>(null);

  showAiModal = signal(false);
  aiInitialRegimen = signal<string>('');

  showSearchModal = signal(false);
  showUserManagementModal = signal(false);
  showProfileModal = signal(false);
  showDoseModal = signal(false);
  showCalcModal = signal(false);
  calcTab = signal('bmi');
  /** Calculadoras listadas en el menú hamburguesa (móvil). */
  readonly calcTools: { id: string; label: string; icon: string }[] = [
    { id: 'bmi', label: 'IMC', icon: 'fa-weight-scale' },
    { id: 'apend', label: 'Apendicitis (Alvarado / PAS)', icon: 'fa-notes-medical' },
    { id: 'renal', label: 'Función renal', icon: 'fa-droplet' },
    { id: 'fluids', label: 'Líquidos de mantenimiento', icon: 'fa-bottle-droplet' },
    { id: 'glasgow', label: 'Glasgow (coma)', icon: 'fa-brain' },
    { id: 'cha', label: 'CHA₂DS₂-VASc', icon: 'fa-heart-pulse' },
    { id: 'preg', label: 'Embarazo (FUM / ecografía / MEOWS)', icon: 'fa-baby' },
    { id: 'parkland', label: 'Parkland (quemados)', icon: 'fa-fire' },
    ...SCALES.map((s) => ({ id: s.id, label: s.title, icon: s.icon })),
  ];

  openCalc(tab: string): void {
    this.calcTab.set(tab);
    this.showCalcModal.set(true);
  }
  showSharedModal = signal(false);
  showFriendsModal = signal(false);
  showToolsMenu = signal(false);
  displayName = computed(() => getDisplayName(this.auth.currentUser()));

  // Shortcut Ctrl + K listener
  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.showSearchModal.set(true);
    }
  }

  isMobileView(): boolean {
    return typeof window !== 'undefined' && window.innerWidth < 1024;
  }

  selectDisease(id: string): void {
    this.medical.selectDisease(id);
    if (this.isMobileView()) {
      this.mobileTab.set('detail');
      this.mobileMenuOpen.set(false);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  // --- CRUD Triggers: Category ---
  openNewCategoryModal(): void {
    this.editingCategory.set(null);
    this.showCategoryModal.set(true);
  }

  async saveCategory(data: Omit<Category, 'id' | 'createdAt'> & { id?: string }): Promise<void> {
    if (data.id) {
      const existing = this.medical.categories().find(c => c.id === data.id);
      if (existing) {
        await this.medical.updateCategory({ ...existing, ...data });
      }
    } else {
      await this.medical.addCategory(data);
    }
    this.showCategoryModal.set(false);
  }

  // --- CRUD Triggers: Disease ---
  openNewDiseaseModal(): void {
    this.editingDisease.set(null);
    this.showDiseaseModal.set(true);
  }

  openEditDiseaseModal(disease: Disease, e?: Event): void {
    if (e) e.stopPropagation();
    this.editingDisease.set(disease);
    this.showDiseaseModal.set(true);
  }

  confirmDeleteDisease(disease: Disease, e: Event): void {
    e.stopPropagation();
    this.confirmDialogState.set({
      isOpen: true,
      title: '¿Eliminar Patología?',
      message: '¿Estás seguro de eliminar esta patología clínica y todos sus esquemas terapéuticos asociados?',
      itemName: disease.name,
      confirmText: 'Sí, eliminar patología',
      type: 'danger',
      icon: 'fa-disease',
      onConfirm: async () => {
        await this.medical.deleteDisease(disease.id);
        this.toast.success('Patología eliminada', `"${disease.name}" eliminada correctamente.`);
      }
    });
  }

  /** Comparte todos los esquemas de la patología con los amigos del usuario. */
  async confirmShareDisease(disease: Disease, e?: Event): Promise<void> {
    e?.stopPropagation();
    const treatments = this.medical.treatments().filter(t => t.diseaseId === disease.id);
    if (!treatments.length) {
      this.toast.warning('Sin esquemas', `Agrega un esquema a "${disease.name}" para poder compartirla.`);
      return;
    }

    if (!(await this.friends.load())) return;
    const total = this.friends.friends().length;
    if (!total) {
      this.confirmDialogState.set({
        isOpen: true,
        title: 'Aún no tienes amigos',
        message: 'Agrega a tus colegas como amigos para poder compartirles esta patología.',
        confirmText: 'Agregar amigos',
        type: 'info',
        icon: 'fa-user-plus',
        onConfirm: () => this.showFriendsModal.set(true),
      });
      return;
    }

    const schemes = treatments.length === 1 ? 'su esquema' : `sus ${treatments.length} esquemas`;
    this.confirmDialogState.set({
      isOpen: true,
      title: '¿Compartir con tus amigos?',
      message: `${total === 1 ? 'Tu amigo podrá' : `Tus ${total} amigos podrán`} ver e importar ${schemes}, con recomendaciones y notas clínicas. Si ya lo compartiste, se actualizará la copia.`,
      itemName: disease.name,
      confirmText: 'Compartir',
      type: 'info',
      icon: 'fa-share-nodes',
      onConfirm: async () => { await this.sharing.shareTreatments(disease, treatments); },
    });
  }

  async saveDisease(data: Omit<Disease, 'id' | 'createdAt'> & { id?: string }): Promise<void> {
    if (data.id) {
      const existing = this.medical.diseases().find(d => d.id === data.id);
      if (existing) {
        await this.medical.updateDisease({ ...existing, ...data });
      }
    } else {
      await this.medical.addDisease(data);
    }
    this.showDiseaseModal.set(false);
  }

  // --- CRUD Triggers: Treatment ---
  openNewTreatmentModal(): void {
    this.editingTreatment.set(null);
    this.showTreatmentModal.set(true);
  }

  openEditTreatmentModal(treatment: Treatment): void {
    this.editingTreatment.set(treatment);
    this.showTreatmentModal.set(true);
  }

  confirmDeleteTreatment(treatment: Treatment): void {
    this.confirmDialogState.set({
      isOpen: true,
      title: '¿Eliminar Esquema Terapéutico?',
      message: '¿Estás seguro de eliminar este esquema de prescripción y sus recomendaciones?',
      itemName: treatment.name,
      confirmText: 'Sí, eliminar esquema',
      type: 'danger',
      icon: 'fa-capsules',
      onConfirm: async () => {
        await this.medical.deleteTreatment(treatment.id);
        this.toast.success('Esquema eliminado', `"${treatment.name}" eliminado correctamente.`);
      }
    });
  }

  confirmDeleteRecommendation(rec: Recommendation): void {
    this.confirmDialogState.set({
      isOpen: true,
      title: '¿Eliminar Recomendación?',
      message: '¿Deseas remover esta indicación médica del esquema actual?',
      itemName: rec.title || rec.description,
      confirmText: 'Sí, eliminar indicación',
      type: 'danger',
      icon: 'fa-list-check',
      onConfirm: async () => {
        await this.medical.deleteRecommendation(rec.id);
        this.toast.success('Recomendación eliminada', 'La indicación ha sido removida.');
      }
    });
  }

  async saveTreatment(data: Omit<Treatment, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<void> {
    if (data.id) {
      const existing = this.medical.treatments().find(t => t.id === data.id);
      if (existing) {
        await this.medical.updateTreatment({ ...existing, ...data });
      }
    } else {
      await this.medical.addTreatment(data);
    }
    this.showTreatmentModal.set(false);
  }

  // --- CRUD Triggers: Recommendation ---
  openNewRecommendationModal(): void {
    this.editingRecommendation.set(null);
    this.showRecommendationModal.set(true);
  }

  openEditRecommendationModal(rec: Recommendation): void {
    this.editingRecommendation.set(rec);
    this.showRecommendationModal.set(true);
  }

  async saveRecommendation(data: Omit<Recommendation, 'id' | 'createdAt'> & { id?: string }): Promise<void> {
    if (data.id) {
      const existing = this.medical.recommendations().find(r => r.id === data.id);
      if (existing) {
        await this.medical.updateRecommendation({ ...existing, ...data });
      }
    } else {
      await this.medical.addRecommendation(data);
    }
    this.showRecommendationModal.set(false);
  }

  // --- AI Clinical Assistant Triggers ---
  openAiAssistantForDisease(): void {
    this.aiInitialRegimen.set('');
    this.showAiModal.set(true);
  }

  openAiClarifier(treatment: Treatment): void {
    this.aiInitialRegimen.set(treatment.regimen);
    this.showAiModal.set(true);
  }

  async onApplyAiDraft(draft: AiGeneratedDraft): Promise<void> {
    const disease = this.medical.activeDisease();
    if (!disease) return;

    // Create treatment from draft
    const newTreat = await this.medical.addTreatment({
      diseaseId: disease.id,
      name: draft.name,
      regimen: draft.regimen,
      duration: draft.duration,
      clinicalNotes: draft.clinicalNotes,
    });

    if (newTreat) {
      // Create recommendations linked to this new treatment
      for (let idx = 0; idx < draft.recommendations.length; idx++) {
        const rec = draft.recommendations[idx];
        await this.medical.addRecommendation({
          treatmentId: newTreat.id,
          type: rec.type,
          title: rec.title,
          description: rec.description,
          order: idx + 1,
        });
      }
    }

    this.toast.success('Borrador IA Aplicado', `Se creó el esquema "${draft.name}" con sus recomendaciones`);
  }

  async onApplyAiText(improvedText: string): Promise<void> {
    const active = this.medical.activeTreatment();
    if (active) {
      await this.medical.updateTreatment({
        ...active,
        regimen: improvedText,
      });
      this.toast.success('Texto Optimizado', 'La prescripción fue actualizada con formato para el paciente');
    }
  }

  // --- Clipboard Copy Handlers (RF-07) ---
  copyAll(disease: Disease, treatment: Treatment): void {
    const recs = this.medical.recommendationsForActiveTreatment();
    this.clipboard.copyAll(disease, treatment, recs);
  }

  copyTreatment(disease: Disease, treatment: Treatment): void {
    this.clipboard.copyTreatment(disease, treatment);
  }

  copyRecommendations(disease: Disease): void {
    const recs = this.medical.recommendationsForActiveTreatment();
    this.clipboard.copyRecommendations(disease, recs);
  }

  copySingleRecommendation(rec: Recommendation): void {
    this.clipboard.copySingleRecommendation(rec);
  }

  copyClinicalNotes(notes: string): void {
    this.clipboard.copyClinicalNotes(notes);
  }

  // Visual Helpers
  getRecommendationIcon(type: RecommendationType): string {
    switch (type) {
      case 'general': return 'fa-notes-medical';
      case 'diet': return 'fa-apple-whole';
      case 'indication': return 'fa-clipboard-check';
      case 'alarm_sign': return 'fa-triangle-exclamation';
    }
  }

  getRecommendationLabel(type: RecommendationType): string {
    switch (type) {
      case 'general': return 'Cuidado General';
      case 'diet': return 'Dieta y Nutrición';
      case 'indication': return 'Indicación';
      case 'alarm_sign': return 'Signo de Alarma';
    }
  }
}
