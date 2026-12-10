export type ReportType = 'lost' | 'found';

export type ItemCategory =
  | 'Electronics'
  | 'Wallets & IDs'
  | 'Keys'
  | 'Bags & Luggage'
  | 'Accessories'
  | 'Documents'
  | 'Clothing'
  | 'Other';

export type ReportStatus =
  | 'active'
  | 'under_review'
  | 'pending_verification'
  | 'resolved';

export interface ItemReport {
  id: string;
  type: ReportType;
  itemName: string;
  category: ItemCategory;
  description: string;
  imageUrl: string;
  imageAlt: string;
  location: string;
  date: string;
  approximateTime: string;
  additionalNotes?: string;
  status: ReportStatus;
  reportedBy: string;
  createdAt: string;
  isSample: boolean;
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  type: 'report' | 'status' | 'system';
  isSample: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  category: 'status' | 'community' | 'demo';
  relatedReportId?: string;
  isSample: boolean;
}

export interface DemoUserProfile {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  preferredAlertChannel: 'In-App Demo Only' | 'Email (Planned)' | 'Telegram (Planned)';
  bio: string;
}

export type UserRole = 'user' | 'admin';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface UpdateProfileInput {
  full_name: string;
  avatar_url?: string | null;
}

export type LiveReportStatus =
  | 'open'
  | 'under_review'
  | 'matched_pending_verification'
  | 'recovered'
  | 'closed';

export interface BaseLiveReport {
  id: string;
  case_id: string;
  user_id: string;
  item_name: string;
  category: ItemCategory;
  description: string;
  main_image_path: string;
  additional_image_paths: string[];
  main_image_url?: string | null;
  additional_image_urls?: string[];
  brand: string | null;
  colour: string;
  latitude: number;
  longitude: number;
  approximate_time: string;
  status: LiveReportStatus;
  created_at: string;
  updated_at: string;
}

export interface LostReport extends BaseLiveReport {
  report_type: 'lost';
  distinguishing_features: string;
  last_seen_location: string;
  date_lost: string;
  additional_notes: string | null;
}

export interface FoundReport extends BaseLiveReport {
  report_type: 'found';
  visible_characteristics: string;
  found_location: string;
  date_found: string;
  additional_observations: string | null;
}

export type LiveReport = LostReport | FoundReport;

export interface CreateLostReportInput {
  item_name: string;
  category: ItemCategory;
  description: string;
  main_image_file: File;
  additional_image_files?: File[];
  brand?: string;
  colour: string;
  distinguishing_features: string;
  last_seen_location: string;
  latitude: number;
  longitude: number;
  date_lost: string;
  approximate_time: string;
  additional_notes?: string;
}

export interface CreateFoundReportInput {
  item_name: string;
  category: ItemCategory;
  description: string;
  main_image_file: File;
  additional_image_files?: File[];
  brand?: string;
  colour: string;
  visible_characteristics: string;
  found_location: string;
  latitude: number;
  longitude: number;
  date_found: string;
  approximate_time: string;
  additional_observations?: string;
}

export interface UpdateReportInput {
  item_name: string;
  category: ItemCategory;
  description: string;
  brand?: string;
  colour: string;
  location_label: string;
  latitude: number;
  longitude: number;
  event_date: string;
  approximate_time: string;
  traits_or_characteristics: string;
  notes_or_observations?: string;
  new_main_image_file?: File | null;
  kept_additional_image_paths?: string[];
  new_additional_image_files?: File[];
}

export interface PublicReportListing {
  id: string;
  report_type: ReportType;
  case_id: string;
  item_name: string;
  category: ItemCategory;
  description: string;
  brand: string | null;
  colour: string;
  location_summary: string;
  approx_latitude: number;
  approx_longitude: number;
  event_date: string;
  approximate_time: string;
  status: LiveReportStatus;
  created_at: string;
}

export type DiscoverySortOption = 'newest' | 'oldest' | 'distance';

export interface PublicDiscoveryQuery {
  reportType?: 'all' | ReportType;
  search?: string;
  category?: 'all' | ItemCategory;
  location?: string;
  status?: 'all' | LiveReportStatus;
  dateFrom?: string;
  dateTo?: string;
  sort?: DiscoverySortOption;
  refLat?: number | null;
  refLng?: number | null;
  maxDistanceKm?: number | null;
  page?: number;
  pageSize?: number;
  includeSignedUrls?: boolean;
}

export interface PublicDiscoveryItem extends PublicReportListing {
  main_image_path: string;
  main_image_url: string | null;
  distance_km: number | null;
}

export interface PublicDiscoveryResult {
  items: PublicDiscoveryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  error: string | null;
  migrationMissing?: boolean;
}

export interface PublicReportDetail extends PublicReportListing {
  main_image_path: string;
  main_image_url: string | null;
  is_owner: boolean;
}

export interface CreateSightingInput {
  report_type: ReportType;
  report_id: string;
  sighting_location: string;
  approx_latitude?: number | null;
  approx_longitude?: number | null;
  sighting_date: string;
  approximate_time: string;
  details: string;
}

export interface ReportSighting {
  id: string;
  report_type: ReportType;
  report_id: string;
  reporter_id: string;
  sighting_location: string;
  approx_latitude: number | null;
  approx_longitude: number | null;
  sighting_date: string;
  approximate_time: string;
  details: string;
  created_at: string;
}

export type AIAnalysisStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface StructuredItemAnalysis {
  category: string;
  item_type: string;
  colours: {
    primary: string;
    secondary: string | null;
  };
  brand: string | null;
  visible_features: string[];
  description_keywords: string[];
  image_quality: 'clear' | 'moderate' | 'poor';
  shape_and_material: string;
  visual_facts: string[];
  description_attributes: {
    brand_or_model_refs: string[];
    colour_descriptions: string[];
    distinctive_characteristics: string[];
    synonyms: string[];
  };
  confidence: number;
  uncertainty_notes: string[];
}

export interface ReportAIAnalysis {
  id: string;
  report_id: string;
  report_type: ReportType;
  user_id: string;
  model_identifier: string;
  structured_analysis: StructuredItemAnalysis | null;
  analysis_status: AIAnalysisStatus;
  confidence: number | null;
  attempt_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export type ConfidenceTier = 'high_priority' | 'review' | 'low_confidence';

export type MatchStatus =
  | 'candidate'
  | 'under_review'
  | 'pending_verification'
  | 'confirmed_recovery'
  | 'rejected'
  | 'dismissed';

export type MatchDecision = 'pending' | 'accepted' | 'rejected';

export interface MatchDimensionScore {
  score: number | null;
  status: 'evaluated' | 'unknown';
  weight: number;
  reason: string;
}

export interface MatchScoreBreakdown {
  image_similarity: MatchDimensionScore;
  item_characteristics: MatchDimensionScore;
  description_similarity: MatchDimensionScore;
  location_proximity: MatchDimensionScore;
  date_time_proximity: MatchDimensionScore;
  weights: {
    image_similarity: number;
    item_characteristics: number;
    description_similarity: number;
    location_proximity: number;
    date_time_proximity: number;
  };
  available_evidence_ratio: number;
  unknown_dimensions: string[];
  comparison_method: string;
  distance_km: number | null;
  days_apart: number | null;
}

export interface MatchAIReasoning {
  visual_attribute_alignment: number | null;
  summary: string;
  matching_evidence: string[];
  discrepancies: string[];
  missing_or_unknown: string[];
  suggested_verification_questions: string[];
}

export interface ReportMatchItem {
  id: string;
  match_code: string;
  lost_report_id: string;
  found_report_id: string;
  total_score: number;
  confidence_tier: ConfidenceTier;
  score_breakdown: MatchScoreBreakdown;
  ai_reasoning: MatchAIReasoning;
  model_identifier: string;
  match_status: MatchStatus;
  lost_owner_decision: MatchDecision;
  found_owner_decision: MatchDecision;
  viewer_role: 'lost_owner' | 'found_holder';
  my_decision: MatchDecision;
  my_case_id: string;
  my_item_name: string;
  counterpart_case_id: string;
  counterpart_item_name: string;
  counterpart_category: string;
  counterpart_colour: string;
  counterpart_brand: string | null;
  counterpart_location_summary: string;
  counterpart_event_date: string;
  counterpart_main_image_path: string;
  counterpart_main_image_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LostItemFormValues {
  itemName: string;
  category: ItemCategory | '';
  description: string;
  imageUrl: string;
  imageName: string;
  lastSeenLocation: string;
  lastSeenDate: string;
  approximateTime: string;
  identifyingFeatures: string;
}

export interface FoundItemFormValues {
  itemName: string;
  category: ItemCategory | '';
  description: string;
  imageUrl: string;
  imageName: string;
  foundLocation: string;
  foundDate: string;
  approximateTime: string;
  observations: string;
}
