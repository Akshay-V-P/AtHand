import { LocationResult } from "../entities/LocationResult";

export interface IGeocodingProvider{
    search(query:string):Promise<LocationResult[]>
}