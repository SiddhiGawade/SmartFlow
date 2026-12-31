"""
Which websites may use this server.

Browsers say which site a request comes from in its Origin header. CORS settings do not
apply to WebSockets, so those are checked in api/session.py.
"""

import os
import re
from typing import Optional

# The live site (-city), its first address (-wine), and Vercel's previews of other branches
SITE = r"https://smart-flow(-city|-wine|-[a-z0-9-]+-siddhi-gawades-projects)\.vercel\.app"

ON_RENDER = "RENDER" in os.environ  # set by Render; anything goes on a developer's computer

ALLOWED_ORIGINS = SITE if ON_RENDER else ".*"


def is_allowed(origin: Optional[str]) -> bool:
    return re.fullmatch(ALLOWED_ORIGINS, origin or "") is not None
