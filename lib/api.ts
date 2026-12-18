const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8082';

export interface LoginResponse {
  token: string;
  message?: string;
  status?: string;
  fullName?: string;
}

// ─── Access control types ────────────────────────────────────────────────────
export interface RoleSummary {
  id: number;
  code: string;
  name: string;
}

export interface CurrentUser {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  accountTypes: string[];
  admin: boolean;
  superAdmin: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  roles: RoleSummary[];
  permissions: string[];
}

export interface AdminUser {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  gender: string | null;
  address: string | null;
  enabled: boolean;
  superAdmin: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string | null;
  roles: RoleSummary[];
}

export interface AdminRole {
  id: number;
  code: string;
  name: string;
  description: string | null;
  systemRole: boolean;
  editable: boolean;
  deletable: boolean;
  permissions: string[];
  userCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface PermissionGroup {
  module: string;
  label: string;
  permissions: { code: string; description: string }[];
}

export interface AuditLogEntry {
  id: number;
  createdAt: string;
  actorId: number | null;
  actorPhone: string | null;
  actorName: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: string | null;
  ipAddress: string | null;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminUserPayload {
  fullName: string;
  phone?: string;
  email?: string;
  gender?: string;
  address?: string;
  password?: string;
  roleIds: number[];
}

export interface RolePayload {
  name: string;
  description?: string;
  permissions: string[];
}

// ─── Commission payments ─────────────────────────────────────────────────────
export type CommissionStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface CommissionOrder {
  orderId: number;
  serviceName: string | null;
  customerName: string | null;
  status: string;
  requestDate: string | null;
  price: number | null;
  commission: number | null;
}

export interface CommissionPayment {
  id: number;
  providerId?: number;
  providerName?: string;
  providerPhone?: string;
  ordersTotal: number;
  commissionRate: number;
  amount: number;
  transactionId: string;
  paymentChannel: string | null;
  status: CommissionStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
  reviewNote: string | null;
  orderCount?: number;
  orders?: CommissionOrder[];
  [key: string]: unknown;
}

export interface PaymentAccount {
  bank: string;
  accountName: string;
  accountNumber: string;
}

/** Commission and rejection rules, edited on the Commissions page. */
/** ALL_CATEGORIES: one rate for every category. PER_CATEGORY: each category's own rate (else the default). */
export type CommissionMode = 'ALL_CATEGORIES' | 'PER_CATEGORY';

export interface MarketplaceSettings {
  commissionPercent: number;
  commissionMode?: CommissionMode;
  unpaidOrderLimit: number;
  rejectionWarningAfter: number;
  rejectionBlockAfter: number;
  accounts: PaymentAccount[];
  maxCommissionPercent?: number;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

// ─── Advertisements ──────────────────────────────────────────────────────────
/** Commission settings for one category. commissionPercent null = uses the marketplace default. */
export interface CategoryCommission {
  categoryId: number;
  name: string;
  active: boolean;
  commissionPercent: number | null;
  effectivePercent: number;
  usesDefault: boolean;
}

export interface CategoryCommissionOverview {
  commissionMode: CommissionMode;
  defaultPercent: number;
  maxCommissionPercent: number;
  categories: CategoryCommission[];
}

export type ModerationTarget = 'categories' | 'services' | 'providers' | 'customers';

export interface StatusChangeResult {
  id: number;
  enabled: boolean;
  reason: string | null;
}

export interface Advertisement {
  id: number;
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  linkUrl: string | null;
  targetCategory: string | null;
  backgroundColor: string | null;
  hasImage: boolean;
  imageUrl: string | null;
  active: boolean;
  live: boolean;
  displayOrder: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string | null;
}

export interface AdvertisementInput {
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  linkUrl?: string;
  targetCategory?: string;
  backgroundColor?: string;
  displayOrder?: number;
  active: boolean;
  startsAt?: string;
  endsAt?: string;
}

/** Extracts a displayable message from an unknown thrown value. */
// ─── App translations ─────────────────────────────────────────────────
export interface AppLanguage {
  code: string;
  name: string;
  nativeName: string;
  enabled: boolean;
  default: boolean;
  displayOrder: number;
  version: string;
  updatedAt: string | null;
  totalKeys: number;
  translatedKeys: number;
  missingKeys: number;
  percent: number;
}

export interface TranslationKey {
  id: number;
  key: string;
  group: string;
  description: string | null;
  /** language code -> text */
  values: Record<string, string>;
  /** Languages whose text doesn't use the same {{placeholders}} as English */
  placeholderIssues: string[];
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface TranslationKeyPage {
  content: TranslationKey[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  groups: string[];
}

export interface TranslationKeyInput {
  key?: string;
  group?: string;
  description?: string;
  values?: Record<string, string>;
}

export interface TranslationImportResult {
  language: string;
  created: number;
  updated: number;
  unchanged: number;
  skipped: string[];
  rejected: { key: string; reason: string }[];
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
  });
  const str = q.toString();
  return str ? `?${str}` : '';
}

// ─── Helper: build national ID image URL by phone ───────────────────────────
export function getNationalIdUrl(phone: string | null): string | null {
  if (!phone) return null;
  return `${BASE_URL}/api/files/national-id?phone=${encodeURIComponent(phone)}`;
}

export function getCategoryImageUrl(name: string | null): string | null {
  if (!name) return null;
  return `${BASE_URL}/api/files/category-image?name=${encodeURIComponent(name)}`;
}

class ApiClient {
  private token: string | null = null;

  setToken(token: string) {
    this.token = token;
    localStorage.setItem('adminToken', token);
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('adminToken');
    }
    return this.token;
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('adminToken');
  }
  


  private async publicRequest(endpoint: string, options: RequestInit = {}) {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${BASE_URL}${cleanEndpoint}`;
  
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  
    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}: Error occurred`;
      try {
        const errorData = await response.json();
        // Use the 'message' field from your API response
        errorMessage = errorData.message || JSON.stringify(errorData);
      } catch (e) {
        // Fallback if the response isn't JSON
        errorMessage = await response.text();
      }
      throw new Error(errorMessage);
    }
  
    return response.json();
  }
  // ─── Authenticated request ───────────────────────────────────────────
  // private async authRequest(endpoint: string, options: RequestInit = {}) {
  //   const token = this.getToken();

  //   if (!token) {
  //     window.dispatchEvent(new Event('token-expired'));
  //     throw new Error('No auth token found. Please log in.');
  //   }

  //   const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  //   const url = `${BASE_URL}${cleanEndpoint}`;

  //   console.log(`📡 [${options.method || 'GET'}] ${url}`);

  //   try {
  //     const response = await fetch(url, {
  //       ...options,
  //       headers: {
  //         'Content-Type': 'application/json',
  //         'Authorization': `Bearer ${token}`,
  //         ...options.headers,
  //       },
  //     });

  //     console.log(`📨 Response: ${response.status} ${response.statusText}`);

  //     if (response.status === 401) {
  //       this.clearToken();
  //       window.dispatchEvent(new Event('token-expired'));
  //       throw new Error('Token expired. Please login again.');
  //     }

  //     if (!response.ok) {
  //       const errorText = await response.text().catch(() => 'No error message');
  //       throw new Error(`HTTP ${response.status}: ${errorText}`);
  //     }

  //     return response.json();
  //   } catch (error: any) {
  //     console.error('❌ Fetch Error:', error.message);
  //     console.error('🔗 Failed URL:', url);

  //     if (error.message.includes('Failed to fetch')) {
  //       throw new Error(`Cannot connect to backend at ${BASE_URL}. Make sure Spring Boot is running on port 8082.`);
  //     }

  //     throw error;
  //   }
  // }
  private async authRequest(endpoint: string, options: RequestInit = {}) {
    const token = this.getToken();
  
    if (!token) {
      window.dispatchEvent(new Event('token-expired'));
      throw new Error('No auth token found. Please log in.');
    }
  
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${BASE_URL}${cleanEndpoint}`;
  
    console.log(`📡 [${options.method || 'GET'}] ${url}`);
  
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...options.headers,
        },
      });
  
      console.log(`📨 Response: ${response.status} ${response.statusText}`);
  
      // Handle 401 specifically
      if (response.status === 401) {
        this.clearToken();
        window.dispatchEvent(new Event('token-expired'));
        throw new Error('Token expired. Please login again.');
      }
  
      // Handle non-200 responses by parsing the JSON error message
      if (!response.ok) {
        let errorMessage: string;
        try {
          const errorData = await response.json();
          // Account still on a temporary password: the layout sends the user to the change-password page
          if (response.status === 403 && errorData.code === 'PASSWORD_CHANGE_REQUIRED') {
            window.dispatchEvent(new Event('password-change-required'));
          }
          // Extract the 'message' field from your API's JSON response
          errorMessage = errorData.message || `HTTP ${response.status}: An error occurred`;
        } catch (e) {
          // Fallback if the body is not JSON
          errorMessage = await response.text().catch(() => `HTTP ${response.status}: Unexpected error`);
        }
        throw new Error(errorMessage);
      }
  
      return response.json();
    } catch (error: any) {
      console.error('❌ Fetch Error:', error.message);
      
      // Provide a helpful hint for network connectivity issues
      if (error.message.includes('Failed to login')) {
        throw new Error(`Cannot connect to backend at ${BASE_URL}. Make sure the server is running.`);
      }
  
      // Re-throw the clean error message to be caught by the UI
      throw error;
    }
  }
  

  // ─── Authenticated image fetch (returns blob URL) ────────────────────
  async fetchImageAsBlob(url: string): Promise<string | null> {
    const token = this.getToken();
    if (!token) return null;

    try {
      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!response.ok) return null;

      const blob = await response.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  // ─── Multipart (form-data) request: the browser sets the boundary header ─
  private async formRequest(endpoint: string, method: 'POST' | 'PUT', form: FormData) {
    const token = this.getToken();
    if (!token) {
      window.dispatchEvent(new Event('token-expired'));
      throw new Error('No auth token found. Please log in.');
    }
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (response.status === 401) {
      this.clearToken();
      window.dispatchEvent(new Event('token-expired'));
      throw new Error('Session expired. Please log in again.');
    }
    if (!response.ok) {
      let message = `HTTP ${response.status}: Request failed`;
      try {
        const data = await response.json();
        message = data.message || message;
      } catch {
        /* not JSON */
      }
      throw new Error(message);
    }
    return response.json();
  }

  /** Authenticated file download as an object URL plus its type (images or PDF). */
  async fetchFile(endpoint: string): Promise<{ url: string; type: string } | null> {
    const token = this.getToken();
    if (!token) return null;
    try {
      const response = await fetch(`${BASE_URL}${endpoint}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) return null;
      const blob = await response.blob();
      return { url: URL.createObjectURL(blob), type: blob.type };
    } catch {
      return null;
    }
  }

  // ─── Commission payments ─────────────────────────────────────────────
  async getCommissionPayments(status?: CommissionStatus | ''): Promise<CommissionPayment[]> {
    return this.authRequest(`/api/admin/commission-payments${toQuery({ status: status || undefined })}`);
  }

  async getCommissionPayment(id: number): Promise<CommissionPayment> {
    return this.authRequest(`/api/admin/commission-payments/${id}`);
  }

  async getCommissionReceipt(id: number) {
    return this.fetchFile(`/api/admin/commission-payments/${id}/receipt`);
  }

  async approveCommissionPayment(id: number, note?: string): Promise<CommissionPayment> {
    return this.authRequest(`/api/admin/commission-payments/${id}/approve`, {
      method: 'PUT',
      body: JSON.stringify({ note: note || null }),
    });
  }

  async rejectCommissionPayment(id: number, note: string): Promise<CommissionPayment> {
    return this.authRequest(`/api/admin/commission-payments/${id}/reject`, {
      method: 'PUT',
      body: JSON.stringify({ note }),
    });
  }

  /** Lifts the block applied after too many consecutive order rejections. */
  async getMarketplaceSettings(): Promise<MarketplaceSettings> {
    return this.authRequest('/api/admin/marketplace-settings');
  }

  async updateMarketplaceSettings(settings: MarketplaceSettings): Promise<MarketplaceSettings> {
    return this.authRequest('/api/admin/marketplace-settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  async getCategoryCommissions(): Promise<CategoryCommissionOverview> {
    return this.authRequest('/api/admin/categories/commission');
  }

  /** Same rate for all categories, or a separate rate per category. */
  async updateCommissionMode(commissionMode: CommissionMode): Promise<MarketplaceSettings> {
    return this.authRequest('/api/admin/marketplace-settings/commission-mode', {
      method: 'PUT',
      body: JSON.stringify({ commissionMode }),
    });
  }

  /** percent null puts the category back on the marketplace default rate. */
  async updateCategoryCommission(categoryId: number, percent: number | null): Promise<CategoryCommission> {
    return this.authRequest(`/api/admin/categories/${categoryId}/commission`, {
      method: 'PUT',
      body: JSON.stringify({ commissionPercent: percent }),
    });
  }

  /** Enables or disables a category, service, provider or customer. A reason is required to disable. */
  async setStatus(target: ModerationTarget, id: number, enabled: boolean, reason?: string): Promise<StatusChangeResult> {
    return this.authRequest(`/api/admin/${target}/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled, reason: reason ?? null }),
    });
  }

  async unblockProvider(providerId: number) {
    return this.authRequest(`/api/admin/providers/${providerId}/unblock`, { method: 'PUT' });
  }

  // ─── Advertisements ──────────────────────────────────────────────────
  async getAdvertisements(): Promise<Advertisement[]> {
    return this.authRequest('/api/admin/ads');
  }

  private adForm(input: AdvertisementInput, image?: File | null, removeImage?: boolean): FormData {
    const form = new FormData();
    Object.entries(input).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') form.append(key, String(value));
    });
    if (image) form.append('image', image);
    if (removeImage) form.append('removeImage', 'true');
    return form;
  }

  async createAdvertisement(input: AdvertisementInput, image?: File | null): Promise<Advertisement> {
    return this.formRequest('/api/admin/ads', 'POST', this.adForm(input, image));
  }

  async updateAdvertisement(id: number, input: AdvertisementInput, image?: File | null, removeImage = false): Promise<Advertisement> {
    return this.formRequest(`/api/admin/ads/${id}`, 'PUT', this.adForm(input, image, removeImage));
  }

  async setAdvertisementActive(id: number, active: boolean): Promise<Advertisement> {
    return this.authRequest(`/api/admin/ads/${id}/status`, { method: 'PATCH', body: JSON.stringify({ active }) });
  }

  async deleteAdvertisement(id: number) {
    return this.authRequest(`/api/admin/ads/${id}`, { method: 'DELETE' });
  }

  async getAdvertisementImage(id: number): Promise<string | null> {
    const file = await this.fetchFile(`/api/admin/ads/${id}/image`);
    return file?.url ?? null;
  }

  // ─── App translations ────────────────────────────────────────────────
  async getTranslationLanguages(): Promise<AppLanguage[]> {
    return this.authRequest('/api/admin/i18n/languages');
  }

  async updateTranslationLanguage(code: string, changes: { enabled?: boolean; name?: string; nativeName?: string }): Promise<AppLanguage> {
    return this.authRequest(`/api/admin/i18n/languages/${code}`, { method: 'PATCH', body: JSON.stringify(changes) });
  }

  async getTranslationKeys(params: { search?: string; group?: string; missingIn?: string; page?: number; size?: number }): Promise<TranslationKeyPage> {
    return this.authRequest(`/api/admin/i18n/keys${toQuery(params)}`);
  }

  async createTranslationKey(input: TranslationKeyInput): Promise<TranslationKey> {
    return this.authRequest('/api/admin/i18n/keys', { method: 'POST', body: JSON.stringify(input) });
  }

  async updateTranslationKey(id: number, input: TranslationKeyInput): Promise<TranslationKey> {
    return this.authRequest(`/api/admin/i18n/keys/${id}`, { method: 'PUT', body: JSON.stringify(input) });
  }

  async deleteTranslationKey(id: number) {
    return this.authRequest(`/api/admin/i18n/keys/${id}`, { method: 'DELETE' });
  }

  async exportTranslations(code: string): Promise<Record<string, string>> {
    return this.authRequest(`/api/admin/i18n/export/${code}`);
  }

  async importTranslations(code: string, texts: unknown, createMissingKeys: boolean): Promise<TranslationImportResult> {
    return this.authRequest(`/api/admin/i18n/import/${code}${toQuery({ createMissingKeys })}`, {
      method: 'POST',
      body: JSON.stringify(texts),
    });
  }

  // ─── Auth ────────────────────────────────────────────────────────────
  async login(phone: string, password: string): Promise<LoginResponse> {
    return this.publicRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });
  }

  // ─── Providers ───────────────────────────────────────────────────────
  async getProviders() {
    return this.authRequest('/api/providers');
  }

  async verifyProvider(phone: string, verified: boolean) {
    return this.authRequest(
      `/api/verify?phone=${encodeURIComponent(phone)}&verified=${verified}`,
      { method: 'PUT' }
    );
  }

  // ─── Provider National ID image ──────────────────────────────────────
  async getProviderImage(phone: string): Promise<string | null> {
    const url = getNationalIdUrl(phone);
    if (!url) return null;
    return this.fetchImageAsBlob(url);
  }


  // ─── Category image ───────────────────────────────────────────────────
async getCategoryImage(name: string): Promise<string | null> {
  const url = getCategoryImageUrl(name);
  if (!url) return null;
  return this.fetchImageAsBlob(url);
}

// ─── Add Category (multipart/form-data) ──────────────────────────────
async addCategory(name: string, description: string, image: File): Promise<any> {
  const token = this.getToken();
  if (!token) throw new Error('No auth token found. Please log in.');

  const formData = new FormData();
  formData.append('name', name);
  formData.append('description', description);
  formData.append('image', image);

  const response = await fetch(`${BASE_URL}/api/categories`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      // ⚠️ Do NOT set Content-Type here — browser sets it automatically with boundary for multipart
    },
    body: formData,
  });

  if (response.status === 401) {
    this.clearToken();
    throw new Error('Session expired. Please log in again.');
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'No error details');
    throw new Error(`HTTP ${response.status}: ${errorText}`);
  }

  return response.json();
}
  // ─── Categories ──────────────────────────────────────────────────────
  async getCategories() {
    return this.authRequest('/api/categories');
  }

  // ─── Customers ───────────────────────────────────────────────────────
  async getCustomers() {
    return this.authRequest('/api/customers/all');
  }
  // ─── Orders ───────────────────────────────────────────────────────────
async getAllOrders() {
  return this.authRequest('/api/orders/all');
}
async getDashboard() {
  return this.authRequest('/api/dashboard/stats');
}
async getAllservices(){

  return this.authRequest('/api/services/getAllServiceForAdmin?roleContext=ROLE_CUSTOMER')
}
async updateServiceStatus(serviceId: number, approved: boolean) {
  return this.authRequest(`/api/services/${serviceId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ approved }),
  });
}
async getFeedback(){

  return this.authRequest('/api/feedback/all')
}

// Add these methods to your ApiClient class

async updateCategory(id: number, name: string, description: string, image?: File) {
  const token = this.getToken();
  if (!token) throw new Error('No auth token found. Please log in.');

  const formData = new FormData();
  formData.append('name', name);
  formData.append('description', description);
  if (image) formData.append('image', image);

  const response = await fetch(`${BASE_URL}/api/categories/${id}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
  });

  if (response.status === 401) {
    this.clearToken();
    throw new Error('Session expired. Please login again.');
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Update failed');
    throw new Error(errorText);
  }

  return response.json();
}

// ─── Current user / own account ───────────────────────────────────────
async getMe(): Promise<CurrentUser> {
  return this.authRequest('/api/auth/me');
}

async changeOwnPassword(currentPassword: string, newPassword: string, confirmPassword: string): Promise<{ token: string; message: string }> {
  const result = await this.authRequest('/api/admin/account/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });
  // Changing the password revokes existing tokens; the backend returns a fresh one
  if (result?.token) this.setToken(result.token);
  return result;
}

// ─── Admin users ──────────────────────────────────────────────────────
async getAdminUsers(params: { search?: string; enabled?: boolean | null; roleId?: number | null; page?: number; size?: number } = {}): Promise<Page<AdminUser>> {
  return this.authRequest(`/api/admin/users${toQuery(params)}`);
}

async createAdminUser(payload: AdminUserPayload): Promise<AdminUser> {
  return this.authRequest('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) });
}

async updateAdminUser(id: number, payload: AdminUserPayload): Promise<AdminUser> {
  return this.authRequest(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
}

async setAdminUserStatus(id: number, enabled: boolean): Promise<AdminUser> {
  return this.authRequest(`/api/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ enabled }) });
}

async resetAdminUserPassword(id: number, newPassword: string) {
  return this.authRequest(`/api/admin/users/${id}/reset-password`, { method: 'POST', body: JSON.stringify({ newPassword }) });
}

async deleteAdminUser(id: number) {
  return this.authRequest(`/api/admin/users/${id}`, { method: 'DELETE' });
}

// ─── Roles & permissions ──────────────────────────────────────────────
async getRoles(): Promise<AdminRole[]> {
  return this.authRequest('/api/admin/roles');
}

async getPermissionCatalog(): Promise<PermissionGroup[]> {
  return this.authRequest('/api/admin/permissions');
}

async createRole(payload: RolePayload): Promise<AdminRole> {
  return this.authRequest('/api/admin/roles', { method: 'POST', body: JSON.stringify(payload) });
}

async updateRole(id: number, payload: RolePayload): Promise<AdminRole> {
  return this.authRequest(`/api/admin/roles/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
}

async deleteRole(id: number) {
  return this.authRequest(`/api/admin/roles/${id}`, { method: 'DELETE' });
}

// ─── Audit log ────────────────────────────────────────────────────────
async getAuditLogs(params: { search?: string; action?: string; page?: number; size?: number } = {}): Promise<Page<AuditLogEntry>> {
  return this.authRequest(`/api/admin/audit-logs${toQuery(params)}`);
}

async deleteCategory(id: number) {
  const token = this.getToken();
  if (!token) throw new Error('No auth token found.');

  const response = await fetch(`${BASE_URL}/api/categories/${id}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (response.status === 401) {
    this.clearToken();
    throw new Error('Session expired.');
  }

  if (!response.ok) {
    throw new Error('Failed to delete category');
  }

  return true;
}
}

export const apiClient = new ApiClient();