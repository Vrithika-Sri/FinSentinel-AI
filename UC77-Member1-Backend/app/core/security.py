import secrets

from fastapi import Header, HTTPException, Request


def require_user(request: Request, x_api_key: str = Header(default='')):
    settings = request.app.state.settings
    if settings.auth_enabled and not (secrets.compare_digest(x_api_key, settings.api_key)
                                      or secrets.compare_digest(x_api_key, settings.approver_api_key)):
        raise HTTPException(401, 'Valid X-API-Key required')


def require_approver(request: Request, x_api_key: str = Header(default='')):
    settings = request.app.state.settings
    if settings.auth_enabled and not secrets.compare_digest(x_api_key, settings.approver_api_key):
        raise HTTPException(403, 'Approver credential required')
