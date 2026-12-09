import { IGeocodingProvider } from "../../domain/interfaces/IGeocodingProvider";

export class LocationResolverService{
    constructor(
        private readonly geocodeProvider: IGeocodingProvider,
    ) { }
    
    async resolve(locationText: string) {
        const result = await this.geocodeProvider.search(locationText)

        if (!result.length) {
            return {
                status: "NOT_FOUND",
                result: []
            }
        }

        if (result.length > 1) {
            return {
                status: "AMBIGOUS",
                result
            }
        }

        return {
            status: "RESOLVED",
            location:result[0]
        }
    }
}