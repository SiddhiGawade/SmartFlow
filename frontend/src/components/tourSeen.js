const SEEN = 'tour seen';

export function wasTourSeen() {
  try {
    return localStorage.getItem(SEEN) === '1';
  } catch {
    return true; // without storage it would come back on every page
  }
}

export function rememberTour() {
  try {
    localStorage.setItem(SEEN, '1');
  } catch {
    // Nothing to do
  }
}
