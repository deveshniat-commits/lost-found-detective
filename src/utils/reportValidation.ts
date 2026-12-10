import type { ItemCategory, ReportType } from '../types';

export interface LiveReportFormValues {
  itemName: string;
  category: ItemCategory | '';
  description: string;
  brand: string;
  colour: string;
  traitsOrCharacteristics: string;
  locationLabel: string;
  latitude: number | null;
  longitude: number | null;
  locationConfirmed: boolean;
  eventDate: string;
  approximateTime: string;
  notesOrObservations: string;
  mainFile: File | null;
  additionalFiles: File[];
}

export interface LiveReportFormErrors {
  itemName?: string;
  category?: string;
  description?: string;
  colour?: string;
  traitsOrCharacteristics?: string;
  mainPhoto?: string;
  location?: string;
  eventDate?: string;
  approximateTime?: string;
}

/** Validate Lost or Found report form values deterministically. */
export function validateLiveReportValues(
  values: LiveReportFormValues,
  options: { reportType: ReportType; isEditMode: boolean }
): LiveReportFormErrors {
  const isLost = options.reportType === 'lost';
  const next: LiveReportFormErrors = {};

  if (!values.itemName.trim() || values.itemName.trim().length < 3) {
    next.itemName = 'Item name is required (at least 3 characters).';
  }
  if (!values.category) {
    next.category = 'Please select a category.';
  }
  if (!values.description.trim() || values.description.trim().length < 15) {
    next.description = 'Detailed description is required (at least 15 characters).';
  }
  if (!options.isEditMode && !values.mainFile) {
    next.mainPhoto = 'Please upload a main photograph (JPEG, PNG, or WEBP).';
  }
  if (!values.colour.trim() || values.colour.trim().length < 2) {
    next.colour = 'Colour is required.';
  }
  if (
    !values.traitsOrCharacteristics.trim() ||
    values.traitsOrCharacteristics.trim().length < 3
  ) {
    next.traitsOrCharacteristics = isLost
      ? 'Distinguishing features are required.'
      : 'Visible characteristics are required.';
  }

  if (
    !values.locationLabel.trim() ||
    values.locationLabel.trim().length < 3 ||
    values.latitude === null ||
    values.longitude === null
  ) {
    next.location = `Please enter ${
      isLost ? 'last seen location' : 'found location'
    } and select coordinates on the map.`;
  } else if (
    !Number.isFinite(values.latitude) ||
    values.latitude < -90 ||
    values.latitude > 90
  ) {
    next.location = 'Latitude must be between -90 and 90.';
  } else if (
    !Number.isFinite(values.longitude) ||
    values.longitude < -180 ||
    values.longitude > 180
  ) {
    next.location = 'Longitude must be between -180 and 180.';
  } else if (!values.locationConfirmed) {
    next.location = 'Please click "Confirm Location" before submitting.';
  }

  if (!values.eventDate) {
    next.eventDate = isLost ? 'Date lost is required.' : 'Date found is required.';
  } else {
    const selected = new Date(`${values.eventDate}T00:00:00`);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (selected > today) {
      next.eventDate = `${isLost ? 'Date lost' : 'Date found'} cannot be in the future.`;
    }
  }

  if (!values.approximateTime.trim()) {
    next.approximateTime = 'Approximate time is required.';
  }

  return next;
}
