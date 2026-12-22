from decimal import Decimal
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', extra='ignore')
    database_url: str = 'sqlite:///./uc77.db'
    integration_mode: Literal['mock', 'http'] = 'mock'
    auth_enabled: bool = False
    api_key: str = ''
    approver_api_key: str = ''
    agent_api_key: str = ''
    document_service_url: str = 'http://localhost:8002/analyze'
    reconciliation_service_url: str = 'http://localhost:8003/analyze'
    fraud_service_url: str = 'http://localhost:8004/analyze'
    policy_service_url: str = 'http://localhost:8005/analyze'
    agent_timeout_seconds: float = Field(default=10, gt=0)
    workflow_timeout_seconds: float = Field(default=60, gt=0)
    expense_limit: Decimal = Field(default=Decimal('10000'), gt=0)
    high_value_limit: Decimal = Field(default=Decimal('1000000'), gt=0)
    policy_currency: str = Field(default='INR', pattern=r'^[A-Z]{3}$')
    cors_origins: list[str] = Field(default_factory=list)

    @model_validator(mode='after')
    def secure_keys(self):
        if self.auth_enabled and (len(self.api_key) < 24 or len(self.approver_api_key) < 24
                                  or self.api_key == self.approver_api_key):
            raise ValueError('Authentication requires distinct API and approver keys of 24+ characters')
        for origin in self.cors_origins:
            parsed = urlsplit(origin)
            if (parsed.scheme not in {'http', 'https'} or not parsed.hostname
                    or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment):
                raise ValueError('CORS origins must be exact HTTP(S) origins without paths or credentials')
        return self
