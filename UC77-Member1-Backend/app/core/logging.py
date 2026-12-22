import json
import logging


class JsonFormatter(logging.Formatter):
    def format(self, record):
        data = {'level': record.levelname, 'event': record.getMessage(), 'logger': record.name}
        for key in ('workflow_id', 'correlation_id', 'status', 'error_type'):
            if hasattr(record, key):
                data[key] = getattr(record, key)
        return json.dumps(data)


def configure_logging():
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    logger = logging.getLogger('uc77')
    logger.handlers = [handler]
    logger.setLevel(logging.INFO)
    logger.propagate = False
