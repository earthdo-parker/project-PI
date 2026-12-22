export type NavRoute =
  | 'dashboard'
  | 'medicines'
  | 'scanner'
  | 'interactions'
  | 'schedule'
  | 'expiry'
  | 'settings';

export type DosageForm =
  | 'Tablet'
  | 'Capsule'
  | 'Syrup'
  | 'Softgel'
  | 'Drops'
  | 'Inhaler'
  | 'Other';

export type ExpiryStatus = 'safe' | 'expiring_soon' | 'expired';

export type ReminderStatus = 'upcoming' | 'taken' | 'missed';

export type InteractionCategory =
  | 'no_interaction_found'
  | 'potential_interaction'
  | 'insufficient_info';

export interface Medicine {
  id: string;
  name: string;
  brand: string;
  activeIngredients: string;
  strength: string;
  dosageForm: DosageForm;
  category: string;
  frequency: string;
  expiryDate: string; // YYYY-MM-DD
  registrationNumber?: string;
  notes?: string;
  source: 'manual' | 'scanner';
  createdAt: string;
}

export interface MedicationReminder {
  id: string;
  medicineId: string;
  medicineName: string;
  dose: string;
  time: string; // HH:mm
  frequency: 'Daily' | 'Every 8 hours' | 'Every 12 hours' | 'Weekly' | 'As needed';
  startDate: string;
  endDate?: string;
  status: ReminderStatus;
  notes?: string;
}

export interface ActivityItem {
  id: string;
  type: 'scan' | 'medicine_added' | 'interaction_check' | 'reminder_taken';
  title: string;
  description: string;
  timestamp: string;
}

export interface OcrDiagnostics {
  imageDimensions: string;
  resizedDimensions: string;
  fileType: string;
  workerStatus: string;
  languageStatus: string;
  preprocessingStatus: string;
  selectedPass: string;
  ocrExecutionStatus: string;
  catalogStatusLabel: string;
  backendError?: string;
}

export interface OcrExtractionResult {
  mode: 'packaging' | 'prescription';
  medicineName: string;
  brand: string;
  activeIngredients: string;
  strength: string;
  dosageForm: DosageForm;
  expiryDate: string;
  registrationNumber: string;
  frequency: string;
  notes: string;
  rawOcrText: string;
  confidence: number | null;
  unreadableFields: string[];
  isSimulated: boolean;
  engine?: string;
  catalogStatus?: 'verified_match' | 'catalog_suggestion' | 'not_found' | 'backend_offline';
  candidateNames?: string[];
  diagnostics?: OcrDiagnostics;
}

export interface InteractionResultItem {
  id: string;
  pair: [string, string];
  category: InteractionCategory;
  summary: string;
  source: string;
  isSimulated: true;
}

export interface AppSettings {
  userName: string;
  expiryThresholdDays: number;
  browserNotificationsEnabled: boolean;
  cameraPreference: 'environment' | 'user';
}
