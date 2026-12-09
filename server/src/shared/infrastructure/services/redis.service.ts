import { redisClient } from "../../../config/redis"

export const saveToRedis = async (key: string, data: any, expiration?: { EX: number }) => {

    await redisClient.set(key, data, expiration)
}