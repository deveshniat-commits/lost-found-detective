export interface ReportFieldErrors {
  itemName?: string;
  category?: string;
  description?: string;
  location?: string;
  date?: string;
  approximateTime?: string;
}

export function validateBaseReportFields(input: {
  itemName: string;
  category: string;
  description: string;
  location: string;
  date: string;
  approximateTime: string;
  locationLabel: string;
  dateLabel: string;
}): ReportFieldErrors {
  const errors: ReportFieldErrors = {};

  if (!input.itemName.trim()) {
    errors.itemName = 'Item name is required.';
  } else if (input.itemName.trim().length < 3) {
    errors.itemName = 'Item name must be at least 3 characters.';
  }

  if (!input.category) {
    errors.category = 'Please select a category.';
  }

  if (!input.description.trim()) {
    errors.description = 'Description is required.';
  } else if (input.description.trim().length < 15) {
    errors.description =
      'Please provide at least 15 characters describing color, brand, or condition.';
  }

  if (!input.location.trim()) {
    errors.location = `${input.locationLabel} is required.`;
  } else if (input.location.trim().length < 3) {
    errors.location = `Please enter a specific ${input.locationLabel.toLowerCase()}.`;
  }

  if (!input.date) {
    errors.date = `${input.dateLabel} is required.`;
  } else {
    const selected = new Date(`${input.date}T00:00:00`);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (selected > today) {
      errors.date = `${input.dateLabel} cannot be in the future.`;
    }
  }

  if (!input.approximateTime.trim()) {
    errors.approximateTime = 'Approximate time is required.';
  }

  return errors;
}
