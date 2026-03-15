# connectors/base_connector.py
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional

class BaseConnector(ABC):
    """Base class for all data source connectors"""
    
    @abstractmethod
    async def delete_all(self, location: Dict[str, Any], user_id: str) -> bool:
        """Delete all data for user from this system"""
        pass

    @abstractmethod
    async def delete_field(self, location_path: str, value: str, metadata: Optional[Dict] = None) -> bool:
        """Delete a specific field/value from this system"""
        pass
    
    @abstractmethod
    async def search_value(self, value: str, metadata: Optional[Dict] = None) -> list:
        """Search for a specific value across this system"""
        pass